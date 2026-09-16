# Publish the privacy policy with GitHub Pages

The repository now includes `.github/workflows/pages.yml`. It builds CalmClock and publishes `dist`, which contains `privacy.html` and the app assets.

1. Create a GitHub repository (for example `calmclock`) and push this project to its `main` branch.
2. Open the repository's **Settings → Pages**. Under **Build and deployment**, select **GitHub Actions**.
3. Open **Actions**, run **Deploy CalmClock privacy page** once if it did not run automatically, and wait for the green deployment.
4. GitHub will show the Pages address. For a normal project repository it will be `https://YOUR-GITHUB-USERNAME.github.io/REPOSITORY-NAME/privacy.html`.
5. Open that exact URL in an incognito window. It must load without a GitHub login before you paste it into Play Console's privacy-policy field.

The URL depends on your GitHub username and repository name, so it cannot be filled into the app until the repository exists. If you rename the repository later, update the Play listing URL.

Keep the repository public while using GitHub Pages for this policy. Do not commit passwords, upload keys, keystores, or `android/local.properties`.
