Place the built Android APK file here as:
  unarai-student.apk

Build it from /mobile with:
  eas build -p android --profile preview

Then download the generated .apk from Expo and copy it to:
  public/downloads/unarai-student.apk
(Or set VITE_ANDROID_APP_URL in .env to an external direct APK URL.)
