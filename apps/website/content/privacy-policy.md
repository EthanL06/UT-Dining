# Privacy Policy

**Effective Date:** July 27, 2025  
**Last Updated:** December 11, 2026

**UT Dining** (“we,” “our,” or “us”) is committed to respecting your privacy. This Privacy Policy explains how our app handles your information when you use UT Dining.

---

## 1. Information We Collect

We do **not** collect any personally identifiable information (such as name, email, or phone number).

However, we may collect certain non-personal, technical information automatically to improve the app’s performance and user experience:

- **Location Data** (with your permission): Used to show your location on the campus map, to sort places by how close they are, and, if you turn on Nearby Menus, to notify you when you arrive at an open dining hall. For Nearby Menus, iOS watches a small area around each dining hall on your phone and tells the app when you enter or leave one. The app keeps a short history of those times on your phone, so it can skip a hall you just left or live next to, and decides on your phone whether to show a notification. Your location is never sent to our servers or to anyone else.
- **Device & Usage Data**: We use PostHog to anonymously track general app usage patterns, crashes, and performance issues. This includes which screens you open and a few actions, like sharing a menu or turning on Nearby Menus. When the app hits an error or crashes, it sends the error message, where in the app's code it happened, the screen you were on and which app version and update you have, so we can fix it. It does not include your location, favorites, meal plan or allergy list. This helps us improve the app but does not personally identify you.
- **App Updates**: Each time the app opens, it asks utdining.app whether there's a newer update for your app version. It sends the app version, your phone's system, which update you have and a random app ID. We don't keep these; Cloudflare keeps its standard request logs.
- **App Launches**: Each time the app opens, it sends Expo a random app ID, the app version, your phone's system (iOS or Android) and its version. We use this to count how many people use each version of the app. It does not identify you.
- **Push Notification Token** (only if you allow notifications): If you turn on notifications, the app sends a push token and a random device ID to our servers so we can send you notifications. The device ID is random and isn't linked to your name, email or Apple ID. We also keep the last day the app checked in, about once a day. If a token stops working, or the app hasn't been opened on that phone in 90 days, we delete it. For each notification we send, we keep a record of whether it reached your phone for 14 days, then delete it.
- **Favorites for Favorite Alerts** (only if you turn on Favorite Alerts): The app sends the names of your favorite dishes and their dining halls, with the same random device ID, so we can check each morning's menus and notify you when a favorite is served. Nothing else about you is sent. Turning Favorite Alerts off deletes this list from our servers.
- **Dish Ratings** (only if you rate a dish): The first time you rate a dish, the app creates a random anonymous ID with Supabase and sends your thumbs up or down with the dish name and dining hall. The ID is not tied to your name, email, or Apple or Google account. It only makes sure each phone gets one vote per dish and limits how many votes one phone can send. We show only totals, never who voted.
- **How Busy Reports** (only if you send one): When you tell us how busy a place is, the app sends the level you picked, the line length if you picked one, and the place, with the same anonymous ID used for dish ratings. The ID only limits how many reports one phone can send. Reports are combined and shown as a level for 20 minutes, never who sent them, and deleted after 2 days.
- **How Busy and Popular Times**: To show how busy a place usually is, we count how many people opened each place's menu in each 15 minutes, from the PostHog usage data above. We store only those counts per place, never who opened a menu, and delete them after 35 days.
- **Reports of Wrong Info** (only if you send one): When you report wrong hours, a wrong menu or other wrong info about a place or dish, the app sends what you picked, your note if you wrote one, the place and dish, the app version and the same random device ID. The device ID only lets us limit how many reports one phone can send. Reports are read only by the developer and are never shown publicly.

---

## 2. Third-Party Services

We use the following third-party services in our app:

- **Supabase** – For backend functionality like content and data delivery
- **Cloudflare** – To deliver menus and app updates from utdining.app and to store our encrypted backups. Like any web host, it keeps standard request logs, such as IP addresses
- **PostHog** – For anonymous usage analytics, crash reports, and performance tracking
- **Expo Push Notifications** (with Apple Push Notification service) – To deliver push notifications
- **Expo Insights** – To count app launches by app version and phone system

We do **not** share any user data with third parties for marketing or advertising purposes.

---

## 3. Data Storage

Your favorites, meal plan, allergy list and settings are stored **locally on your device**. They are never sent to our servers, except your favorites list if you turn on Favorite Alerts. Meal Reminders, Event Alerts, widgets, Live Activities, Home Screen quick actions and the Your Year card in Year in Food all work from the data on your phone. A Year in Food card leaves your phone only if you share it.

- Local data is retained only for as long as the app remains installed.
- If you delete the app, all locally stored data is permanently removed.
- The only data we store on our servers is the push notification token, the random device ID, your favorites list if you turn on Favorite Alerts, your dish ratings and How Busy reports with their anonymous ID, counts of menu opens per place, and any reports of wrong info you send, all described above. We keep encrypted backups of this data, stored with Cloudflare, so we can restore the app if something breaks. Daily backups are deleted after 35 days and monthly backups after a year. You can stop push notifications at any time in your device settings. To have your token deleted, contact us at the address below.
- There are no accounts, so there is no other cloud-based data to delete or manage.

---

## 4. Permissions We Request

The app may request the following permissions:

- **Location Access** – To show your current location on the interactive campus map and sort places by distance
- **Location Access “Always”** (only if you turn on Nearby Menus) – So your phone can notify you when you arrive at an open dining hall, even when the app is closed. You can turn Nearby Menus off in the app’s Settings at any time.
- **Photos** (only if you tap Save Image when sharing) – To save the image you share to your photos. The app never reads your photos.
- **Notifications** – To alert you about dining hall closures, special hours, or new menu updates, and, if you turn them on, Favorite Alerts, Meal Reminders and Event Alerts

These permissions are optional and can be managed through your device settings.

---

## 5. Website

The website (utdining.app) has no accounts, ads or analytics, and sets no cookies. Favorites and meal plans you make on the website stay in your browser. Our hosting providers, Cloudflare and Vercel, keep standard request logs, such as IP addresses, to run and protect the site.

Shared links open a page on the website for that dish, menu or place. The link only names what you shared, not who shared it.

---

## 6. Children’s Privacy

UT Dining is intended for general use and is **not designed for children under the age of 13**. We do not knowingly collect any personal data from children.

---

## 7. Changes to This Policy

We may update this Privacy Policy occasionally. If we make significant changes, we’ll notify you in the app or through an app update.

---

## 8. Contact Us

If you have any questions or concerns about this Privacy Policy, feel free to contact the developer:

**Ethan Lanting**  
ethanlanting@gmail.com
