# Create CalmClock's Play upload key

Android has two related keys:

- The **private upload key** signs the AAB you upload. Keep the `.jks` file and both passwords secret and backed up.
- The **public upload certificate** is derived from it. Google Play uses it to verify future uploads; it is safe to upload when Play Console asks for the certificate.

## Android Studio method

1. Open the `android` folder in Android Studio.
2. Select **Build → Generate Signed App Bundle / APK**.
3. Choose **Android App Bundle**, select the `app` module, and choose **Create new** beside Key store path.
4. Save the keystore outside the repository (for example `C:\Users\sdoff\Keys\calmclock-upload.jks`). Choose a strong password, alias `calmclock-upload`, and validity of at least 25 years.
5. Complete the wizard. Keep the keystore and passwords in a password manager plus a separate backup.
6. When Play Console offers Play App Signing, enroll. Google will protect the app-signing key; you retain the upload key for future AABs.

## Command-line method

Run this in a private terminal and choose your own password when prompted:

```powershell
keytool -genkeypair -v `
  -keystore "$env:USERPROFILE\Keys\calmclock-upload.jks" `
  -alias calmclock-upload `
  -keyalg RSA -keysize 4096 -validity 10000 -storetype JKS
```

Create the `Keys` folder first if needed. Never put the password in this file or commit the `.jks` file. The repository already ignores `*.jks`, `*.keystore`, and `keystore.properties`.

To inspect or export the public certificate later:

```powershell
keytool -list -v -keystore "$env:USERPROFILE\Keys\calmclock-upload.jks" -alias calmclock-upload
keytool -exportcert -rfc -keystore "$env:USERPROFILE\Keys\calmclock-upload.jks" -alias calmclock-upload -file "$env:USERPROFILE\Keys\calmclock-upload.pem"
```

The `.pem` certificate is public; the `.jks` file is private. Do not send the private file or password by email or commit them to GitHub.

The current `bundleRelease` output is unsigned until you configure this key in Android Studio or in a local Gradle signing configuration. Do not upload the current unsigned AAB.
