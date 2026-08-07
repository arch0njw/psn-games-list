# Dev Environment Setup — Windows 11 + WSL Ubuntu

## Who this is for

New team members on Windows 11 with WSL Ubuntu already installed. This gets you from a blank WSL environment to a fully working Node/React development setup. All development work happens inside WSL — not in Windows directly.

If WSL is not yet installed, run this from a Windows PowerShell terminal (as Administrator) before continuing:

```powershell
wsl --install
```

Restart your machine after installation completes, then open Ubuntu from the Start menu to finish first-time setup (create your Unix username and password).

---

## Overview of What Gets Installed

| Tool | Purpose |
|---|---|
| `nvm` | Manages Node versions; lets you switch between them per project |
| `node` + `npm` | JavaScript runtime and default package manager |
| `pnpm` | The package manager used by this project (faster than npm, better monorepo support) |
| `git` | Version control |
| VS Code + WSL extension | Editor; runs in Windows but works directly inside WSL |
| Windows Terminal | Better terminal experience than the default WSL window |

---

## Step 1 — Open Your WSL Terminal

Open **Windows Terminal** (install it from the Microsoft Store if you don't have it — it's free). Click the dropdown arrow next to the `+` tab and select **Ubuntu**.

All commands from this point forward are run inside the Ubuntu shell unless explicitly noted otherwise.

---

## Step 2 — Update Ubuntu Packages

Before installing anything, sync the package list and upgrade existing packages:

```bash
sudo apt update && sudo apt upgrade -y
```

This may take a few minutes on a fresh install.

---

## Step 3 — Install Git

```bash
sudo apt install git -y
```

Verify:

```bash
git --version
# Expected: git version 2.x.x
```

Configure your identity (replace with your actual name and work email):

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

---

## Step 4 — Install nvm (Node Version Manager)

Do not install Node directly with `apt`. Use `nvm` instead — it lets you install multiple Node versions and switch between them, which is important when different projects require different versions.

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/master/install.sh | bash
```

After the script finishes, reload your shell config:

```bash
source ~/.bashrc
```

Verify nvm is available:

```bash
nvm --version
# Expected: 0.40.x
```

If you get `command not found`, close the terminal and reopen it, then try again.

---

## Step 5 — Install Node

Install the current LTS (Long Term Support) version of Node:

```bash
nvm install --lts
```

Set it as your default:

```bash
nvm alias default node
```

Verify:

```bash
node --version
# Expected: v22.x.x (or current LTS)

npm --version
# Expected: 10.x.x
```

---

## Step 6 — Install pnpm

This project uses `pnpm` as its package manager. Install it via npm:

```bash
npm install -g pnpm
```

Verify:

```bash
pnpm --version
# Expected: 11.x.x or later
```

---

## Step 7 — Install VS Code and the WSL Extension

**On the Windows side** (not in WSL), download and install VS Code from [https://code.visualstudio.com](https://code.visualstudio.com).

After installing, open VS Code. Open the Extensions panel (`Ctrl+Shift+X`) and install:

- **WSL** (publisher: Microsoft) — this is the critical one; it lets VS Code run inside your WSL environment
- **ESLint** (publisher: Microsoft)
- **Prettier** (publisher: Prettier)
- **TypeScript + JavaScript** (usually pre-installed)

After installing the WSL extension, you can open any WSL directory in VS Code by running this from your Ubuntu terminal:

```bash
code .
```

VS Code will open a window connected to WSL. You'll see **WSL: Ubuntu** in the bottom-left corner. This is correct — it means VS Code is running inside your Linux environment, not on Windows.

---

## Step 8 — Configure Windows Terminal (Recommended)

Open Windows Terminal settings (`Ctrl+,`) and set **Ubuntu** as your default profile. This way, every new terminal tab opens directly into WSL.

Also recommended: in the Ubuntu profile settings, set the **Starting directory** to `//wsl$/Ubuntu/home/YOUR_USERNAME` so new tabs open in your home directory instead of the Windows filesystem.

---

## Step 9 — Verify Your File System Location

This is a common source of confusion. You have two filesystems available inside WSL:

| Path | What it is |
|---|---|
| `/home/yourname/` | Your WSL Linux home directory — **use this for all project work** |
| `/mnt/c/` | Your Windows C: drive, mounted inside Linux |

**Always clone repos and do your work under `/home/yourname/`.** Working on the `/mnt/c/` path causes significantly slower file I/O and can cause issues with Node's file watchers.

Check where you are:

```bash
pwd
# Should show: /home/yourname
```

If you're under `/mnt/c/`, navigate home:

```bash
cd ~
```

---

## Step 10 — Create Your Projects Directory

Keep all project repos in a single directory:

```bash
mkdir -p ~/projects
cd ~/projects
```

---

## Step 11 — Smoke Test

Confirm everything works together by creating a quick throwaway Node project:

```bash
cd ~/projects
mkdir test-node && cd test-node
pnpm init -y
node -e "console.log('Node is working. Version: ' + process.version)"
```

Expected output:
```
Node is working. Version: v22.x.x
```

Open it in VS Code:

```bash
code .
```

VS Code should open with the WSL indicator in the bottom-left. If it opens without that indicator, the WSL extension may not be installed correctly — go back to Step 7.

Clean up:

```bash
cd ~/projects
rm -rf test-node
```

---

## Troubleshooting

**`nvm: command not found` after install**
The install script adds lines to `~/.bashrc`. Run `source ~/.bashrc` or close and reopen the terminal.

**`code .` opens a Windows VS Code, not WSL-connected**
Make sure the WSL extension is installed. After installing it, VS Code may need to restart.

**Slow file operations on the project**
You are probably working under `/mnt/c/`. Move your project to `/home/yourname/projects/`.

**`pnpm` not found after `npm install -g pnpm`**
Run `source ~/.bashrc` or open a new terminal tab. npm global binaries sometimes require a shell reload to appear in `PATH`.

**Ubuntu asks for a password you don't remember**
This is your WSL Unix password, set when you first launched Ubuntu. If forgotten, you can reset it from Windows PowerShell: `wsl --user root passwd YOUR_USERNAME`.

---

## Next Step

Once this setup is complete, proceed to **Project Setup** to clone the repo and get the PSN Game Library app running locally.