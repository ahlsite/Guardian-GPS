# Deployment Instructions for GitHub Pages

Follow these steps to deploy Guardian GPS to your GitHub account `ahlsite`.

## Step 1: Create Repository on GitHub

1. Go to https://github.com/new
2. **Repository name**: `guardian-gps`
3. **Description**: "Guardian GPS - Aplicación de seguridad para actividades al aire libre"
4. **Public** (leave it public)
5. **DO NOT** initialize with README, .gitignore, or license
6. Click **"Create repository"**

## Step 2: Link Local Repository to GitHub

Open PowerShell in the project directory and run these commands:

```powershell
cd C:\Users\Usuario\.gemini\antigravity\scratch\guardian-bici

# Add GitHub remote
git remote add origin https://github.com/ahlsite/guardian-gps.git

# Push to GitHub
git push -u origin master
```

## Step 3: Enable GitHub Pages

1. Go to your repository: https://github.com/ahlsite/guardian-gps
2. Click **"Settings"** (top menu)
3. Click **"Pages"** (left sidebar)
4. Under **"Source"**, select:
   - Branch: **`master`**
   - Folder: **`/ (root)`**
5. Click **"Save"**

## Step 4: Configure GitHub Pages to Use `dist` Folder

Since our built files are in `dist/`, we need to deploy that folder:

```powershell
# Create a gh-pages branch with only the dist folder
git checkout --orphan gh-pages
git reset --hard
git clean -fd
Copy-Item dist\index.html index.html
git add index.html
git commit -m "Deploy Guardian GPS to GitHub Pages"
git push origin gh-pages --force

# Go back to master
git checkout master
```

## Step 5: Update GitHub Pages Settings

1. Go back to **Settings → Pages**
2. Change **Branch** to: **`gh-pages`**
3. Folder: **`/ (root)`**
4. Click **"Save"**

## Step 6: Wait and Access

- GitHub Pages takes 1-3 minutes to deploy
- Your app will be live at: **https://ahlsite.github.io/guardian-gps**

---

## Future Updates

To update the app:

```powershell
# Make changes, build, and commit
npm run build
git add .
git commit -m "Update Guardian GPS"
git push origin master

# Deploy to gh-pages
git checkout gh-pages
Copy-Item dist\index.html index.html -Force
git add index.html
git commit -m "Deploy update"
git push origin gh-pages
git checkout master
```
