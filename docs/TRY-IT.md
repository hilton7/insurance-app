# Try Chengetai (Stage 1)

Stage 1 is the real app's first version: you can create an account with your national
ID number, log in, reset a forgotten password, and add, edit and remove your cars.
Everything is saved in a real database. The four payment options on each car show
"Not ready yet" for now; they come in Stages 2 to 4.

The same code runs as an **Android app**, an **iPhone app**, and a **website** for PC.

There are three parts. Do them in order. Each step is small.

---

## Part 1: Create the database (once, about 10 minutes)

The app keeps accounts and cars in **Supabase**, a hosted database. It's free to start.

1. Go to **https://supabase.com/dashboard/sign-up** and sign up. "Continue with GitHub"
   is the easiest, since you already have a GitHub account.
2. Click **New project**.
   - Organization: the one Supabase made for you.
   - Project name: `chengetai`
   - Database password: click **Generate a password**, then copy it somewhere safe
     (a password manager or a note only you can see). You won't need it day to day.
   - Region: pick the one closest to Zimbabwe that's offered (an Africa region if you
     see one, otherwise a Europe one).
   - Click **Create new project** and wait a minute or two while it sets up.
3. Set up the tables:
   - Open this file and copy **all** of it:
     **https://github.com/hilton7/insurance-app/blob/claude/project-thread-klfy3o/supabase/setup.sql**
     (click the "Copy raw file" button, the two-squares icon at the top right of the code).
   - In Supabase, click **SQL Editor** in the left menu.
   - Paste it into the empty box and click **Run** (bottom right).
   - You should see **"Success. No rows returned"**.
4. Let people log in straight after signing up:
   - In the left menu click **Authentication**, then **Sign In / Providers**.
   - Find **Confirm email** and switch it **off**. Click **Save**.
   - (Customers log in with their ID number, not an email address, so there's no email
     to confirm.)
5. Get the two connection details:
   - Click the **Connect** button at the top of the page (or go to **Project Settings**
     then **API Keys**).
   - Copy the **Project URL** (looks like `https://abcdefgh.supabase.co`).
   - Copy the **Publishable key** (starts with `sb_publishable_`).
   - **Send both to Claude in the project thread.** They're safe to share: they only let
     the app talk to the database, and the database's own rules keep each customer's
     data private. Claude will put them into the app for you.

> Never share the **secret** key (starts with `sb_secret_`) or the database password.

---

## Part 2: Try it on your phone (Android or iPhone)

While we're building, you run the app from your computer and your phone shows it
through a free app called **Expo Go**. No app store needed.

**On your computer (once):**

1. Install **Node.js**: go to **https://nodejs.org**, download the **LTS** version for
   your computer, and install it with the normal "Next, Next, Finish" steps.
2. Download the app's code:
   **https://github.com/hilton7/insurance-app/archive/refs/heads/claude/project-thread-klfy3o.zip**
   Unzip it (right-click > Extract All on Windows, or double-click on a Mac).
3. Open a terminal in the `mobile` folder inside it:
   - **Windows:** open the unzipped folder, then the `mobile` folder. Click in the
     address bar at the top, type `cmd` and press Enter. A black window opens.
   - **Mac:** open the Terminal app, type `cd ` (with a space), drag the `mobile`
     folder into the window, and press Enter.
4. Type this and press Enter. It downloads what the app needs (a few minutes the first
   time):

   ```
   npm install
   ```

**On your phone (once):**

5. Install **Expo Go**:
   - Android: **https://play.google.com/store/apps/details?id=host.exp.exponent**
   - iPhone: **https://apps.apple.com/app/expo-go/id982107779**

**Each time you want to try the app:**

6. In the terminal (in the `mobile` folder), type this and press Enter:

   ```
   npx expo start
   ```

   A big square QR code appears.
7. Make sure your phone and computer are on the **same Wi-Fi**.
8. Scan the QR code:
   - **Android:** open Expo Go and tap **Scan QR code**.
   - **iPhone:** open the normal **Camera** app and point it at the code, then tap the
     banner that appears.
9. The app opens on your phone. Tap **Create account** and use your own details.

If the phone can't connect (for example, on office Wi-Fi), stop the terminal with
`Ctrl + C` and start it again with `npx expo start --tunnel`.

## Part 3: Try the website on your PC

- **Right now:** with `npx expo start` running (step 6 above), press the **w** key in
  the terminal. The website opens in your browser. Make the window wide to see the PC
  layout, or narrow to see the phone layout.
- **After Stage 1 is merged:** the website can be published for free on GitHub Pages so
  anyone can open it with a normal link. One-time switch: go to
  **https://github.com/hilton7/insurance-app/settings/pages**, and under **Source**
  choose **GitHub Actions**. After that, every change to the app's main branch updates
  **https://hilton7.github.io/insurance-app/** by itself.

---

## Testing "Forgot password?"

We haven't connected an SMS company yet (that's a later step), so reset codes don't
arrive on the phone. Instead, they wait in the database for you to read:

1. In the app, tap **Forgot password?**, type the ID number and tap **Send code**.
2. In Supabase, click **Table Editor** in the left menu, then the **sms_outbox** table.
3. The newest row has the message with the 6-digit code. Type it into the app with a
   new password.

Only you can see this table in Supabase. Customers can't.

## Renaming the app

The name "Chengetai" lives in one file: **`mobile/brand.json`**. Change the name there and
every screen, the phone's app name and the website title all follow.

## What's in Stage 1 (and what isn't yet)

| Works now | Comes later |
|---|---|
| Create account with national ID number, full name, mobile number and password | SMS sending for reset codes (needs an SMS company) |
| Log in with ID number and password; stays logged in | Locking an account after many wrong passwords (Supabase already slows down repeated tries) |
| Forgot password with a 6-digit code (5 wrong tries and the code stops working; codes expire after 15 minutes) | SMS alert when someone logs in from a new phone |
| Add, edit and remove cars by number plate | Quotes and ZINARA fees (Stage 2), payments (Stage 3) |
| Car page showing whether insurance and licence are still valid, with the four options | Pay for someone else, digital copies, collection codes (Stage 4) |
| Change your phone number, log out | |
| Phone layout and PC layout from the same code | App store versions (Stage 6) |
