import json
import os
import shutil
import subprocess
import threading
import tkinter as tk
import webbrowser
from collections import deque
from datetime import datetime
from pathlib import Path
from tkinter import ttk
from urllib.error import HTTPError, URLError
from urllib.request import urlopen


ROOT = Path(__file__).resolve().parent
TIMEOUT_SECONDS = 2
WEB_APP_URL = "http://localhost:5173/"
SERVERS = (
    ("Frontend (Vite)", WEB_APP_URL),
    ("Backend (Express)", "http://localhost:3001/api/health"),
)


def check_server(name, url):
    try:
        with urlopen(url, timeout=TIMEOUT_SECONDS) as response:
            if not 200 <= response.status < 300:
                return name, f"NOT RUNNING (HTTP {response.status})", False

            if name == "Backend (Express)":
                data = json.loads(response.read())
                if not isinstance(data, dict) or data.get("status") != "ok":
                    return name, "NOT HEALTHY (unexpected response)", False

        return name, "RUNNING", True
    except HTTPError as error:
        return name, f"NOT RUNNING (HTTP {error.code})", False
    except (URLError, TimeoutError, OSError, json.JSONDecodeError) as error:
        return name, f"NOT RUNNING ({error})", False


class ServerStatusApp:
    def __init__(self, root):
        self.root = root
        self.root.title("Local Server Debugger")
        self.root.geometry("650x430")
        self.root.minsize(520, 360)
        self.root.protocol("WM_DELETE_WINDOW", self.close)

        self.busy = False
        self.owned_processes = {}
        self.status_vars = {}
        self.status_labels = {}
        self.activity_history = deque(maxlen=200)
        self.history_window = None
        self.history_text = None

        container = ttk.Frame(root, padding=16)
        container.pack(fill="both", expand=True)

        ttk.Label(
            container, text="Local Server Debugger", font=("Segoe UI", 16, "bold")
        ).pack(anchor="w", pady=(0, 12))

        status_frame = ttk.LabelFrame(container, text="Server status", padding=10)
        status_frame.pack(fill="x")

        for row, (name, url) in enumerate(SERVERS):
            ttk.Label(status_frame, text=name, width=20).grid(
                row=row, column=0, sticky="w", padx=(0, 8), pady=5
            )
            status_var = tk.StringVar(value="Checking...")
            status_label = ttk.Label(status_frame, textvariable=status_var)
            status_label.grid(row=row, column=1, sticky="w", pady=5)
            ttk.Label(status_frame, text=url).grid(
                row=row, column=2, sticky="e", padx=(12, 0), pady=5
            )
            self.status_vars[name] = status_var
            self.status_labels[name] = status_label

        status_frame.columnconfigure(2, weight=1)

        button_frame = ttk.Frame(container)
        button_frame.pack(fill="x", pady=12)

        self.refresh_button = ttk.Button(
            button_frame, text="Refresh", command=self.refresh
        )
        self.refresh_button.pack(side="left", padx=(0, 8))
        self.start_button = ttk.Button(
            button_frame, text="Run servers", command=self.start_servers
        )
        self.start_button.pack(side="left", padx=8)
        self.open_button = ttk.Button(
            button_frame, text="Open web app", command=self.open_web_app
        )
        self.open_button.pack(side="left", padx=8)
        self.stop_button = ttk.Button(
            button_frame, text="Stop servers", command=self.stop_servers
        )
        self.stop_button.pack(side="left", padx=8)

        activity_frame = ttk.LabelFrame(
            container, text="Latest activity", padding=10
        )
        activity_frame.pack(fill="x")
        self.latest_activity = tk.StringVar(value="No activity yet.")
        ttk.Label(
            activity_frame, textvariable=self.latest_activity, wraplength=560
        ).pack(side="left", fill="x", expand=True)
        ttk.Button(
            activity_frame, text="View history", command=self.show_history
        ).pack(side="right", padx=(8, 0))

        self.refresh()

    def set_busy(self, busy):
        self.busy = busy
        state = "disabled" if busy else "normal"
        self.refresh_button.configure(state=state)
        self.start_button.configure(state=state)
        self.stop_button.configure(state=state)

    def log(self, message):
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        entry = f"[{timestamp}] {message}"
        self.activity_history.append(entry)
        self.latest_activity.set(entry)
        self._update_history_view()

    def show_history(self):
        if self.history_window is not None and self.history_window.winfo_exists():
            self.history_window.deiconify()
            self.history_window.lift()
            self.history_window.focus_set()
            return

        window = tk.Toplevel(self.root)
        window.title("Activity history")
        window.geometry("600x350")
        window.transient(self.root)
        window.protocol("WM_DELETE_WINDOW", self.close_history)
        self.history_window = window

        frame = ttk.Frame(window, padding=12)
        frame.pack(fill="both", expand=True)
        history = tk.Text(frame, wrap="word", state="normal")
        self.history_text = history
        scrollbar = ttk.Scrollbar(frame, orient="vertical", command=history.yview)
        history.configure(yscrollcommand=scrollbar.set)
        history.pack(side="left", fill="both", expand=True)
        scrollbar.pack(side="right", fill="y")
        self._update_history_view()

    def close_history(self):
        if self.history_window is not None:
            self.history_window.destroy()
        self.history_window = None
        self.history_text = None

    def _update_history_view(self):
        if (
            self.history_window is None
            or not self.history_window.winfo_exists()
            or self.history_text is None
        ):
            return

        self.history_text.configure(state="normal")
        self.history_text.delete("1.0", "end")
        entries = self.activity_history or ["No activity yet."]
        self.history_text.insert("end", "\n".join(entries))
        self.history_text.configure(state="disabled")
        self.history_text.see("end")

    def open_web_app(self):
        try:
            opened = webbrowser.open(WEB_APP_URL, new=2)
        except webbrowser.Error as error:
            self.log(f"Could not open the web app: {error}")
            return

        if opened:
            self.log(f"Opened the web app at {WEB_APP_URL}")
        else:
            self.log("Could not find a browser to open the web app.")

    def refresh(self):
        if self.busy:
            return
        self.set_busy(True)
        self.log("Checking servers...")
        threading.Thread(target=self._refresh_worker, daemon=True).start()

    def _refresh_worker(self):
        results = [check_server(name, url) for name, url in SERVERS]
        self.root.after(0, self._show_results, results)

    def _show_results(self, results):
        for name, status, running in results:
            self.status_vars[name].set(status)
            color = "#188038" if running else "#b3261e"
            self.status_labels[name].configure(foreground=color)
            self.log(f"{name}: {status}")
        self.set_busy(False)

    def start_servers(self):
        if self.busy:
            return
        node = shutil.which("node")
        if not node:
            self.log("Node.js was not found. Install Node.js and try again.")
            return

        self.set_busy(True)
        self.log("Starting servers that are not already responding...")
        threading.Thread(
            target=self._start_worker, args=(node,), daemon=True
        ).start()

    def _start_worker(self, node):
        vite_script = ROOT / "node_modules" / "vite" / "bin" / "vite.js"
        commands = (
            (
                "Frontend (Vite)",
                [node, str(vite_script), "--config", "client/vite.config.js", "--strictPort"],
            ),
            ("Backend (Express)", [node, "server/server.js"]),
        )

        for name, command in commands:
            _, status, running = check_server(
                name, dict(SERVERS)[name]
            )
            if running:
                self.root.after(
                    0, self.log, f"{name} is already running; leaving it untouched."
                )
                continue

            if name == "Frontend (Vite)" and not vite_script.is_file():
                self.root.after(
                    0, self.log, "Vite is not installed. Run 'npm install' first."
                )
                continue

            try:
                process = subprocess.Popen(
                    command,
                    cwd=ROOT,
                    stdin=subprocess.DEVNULL,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                    bufsize=1,
                )
            except OSError as error:
                self.root.after(0, self.log, f"Could not start {name}: {error}")
                continue

            self.owned_processes[name] = process
            self.root.after(0, self.log, f"Started {name} (PID {process.pid}).")
            threading.Thread(
                target=self._read_process_output,
                args=(name, process),
                daemon=True,
            ).start()

        self.root.after(0, self._finish_operation)

    def _read_process_output(self, name, process):
        if process.stdout is None:
            return
        for line in process.stdout:
            self.root.after(0, self.log, f"[{name}] {line.rstrip()}")

    def stop_servers(self):
        if self.busy:
            return
        active = {
            name: process
            for name, process in self.owned_processes.items()
            if process.poll() is None
        }
        if not active:
            self.log("No servers started by this window to stop.")
            self.log("Servers started elsewhere are left untouched.")
            self.refresh()
            return

        self.set_busy(True)
        self.log("Stopping servers started by this window...")
        threading.Thread(
            target=self._stop_worker, args=(active, False), daemon=True
        ).start()

    def _stop_worker(self, processes, close_window):
        for name, process in processes.items():
            if process.poll() is None:
                if os.name == "nt":
                    subprocess.run(
                        ["taskkill", "/PID", str(process.pid), "/T", "/F"],
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        check=False,
                    )
                else:
                    process.terminate()

                try:
                    process.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()

            self.owned_processes.pop(name, None)
            self.root.after(0, self.log, f"Stopped {name}.")

        self.root.after(0, self._finish_stop, close_window)

    def _finish_stop(self, close_window):
        self.set_busy(False)
        if close_window:
            self.root.destroy()
        else:
            self.refresh()

    def _finish_operation(self):
        self.set_busy(False)
        self.refresh()

    def close(self):
        if self.busy:
            self.log("Wait for the current operation to finish before closing.")
            return

        active = {
            name: process
            for name, process in self.owned_processes.items()
            if process.poll() is None
        }
        if active:
            self.set_busy(True)
            self.log("Stopping servers started by this window before closing...")
            threading.Thread(
                target=self._stop_worker, args=(active, True), daemon=True
            ).start()
        else:
            self.root.destroy()


def main():
    root = tk.Tk()
    ServerStatusApp(root)
    root.mainloop()


if __name__ == "__main__":
    main()
