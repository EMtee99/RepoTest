import tkinter as tk
from tkinter import messagebox


def main():
    root = tk.Tk()
    root.title("Simple User Interface")
    root.geometry("350x200")
    root.resizable(False, False)

    tk.Label(root, text="Enter your name:").pack(pady=(20, 5))
    name_entry = tk.Entry(root, width=30)
    name_entry.pack()

    def greet_user():
        name = name_entry.get().strip()
        if name:
            messagebox.showinfo("Greeting", f"Hello, {name}!")
        else:
            messagebox.showwarning("Input Required", "Please enter your name.")

    tk.Button(root, text="Greet", command=greet_user, width=12).pack(pady=15)

    root.mainloop()


if __name__ == "__main__":
    main()
