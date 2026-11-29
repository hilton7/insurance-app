# Plan: Motor Insurance + ZINARA Licence App (Version 1)

_Status: draft for Hilton to approve. Nothing gets built until it's approved._

## 1. What the app does

People in Zimbabwe use the app on their phone to:

1. Compare motor insurance prices from several insurers and buy one.
2. Renew their ZINARA vehicle licence and ZBC radio licence, together with their insurance or on their own, for their own car or someone else's.
3. Pay with EcoCash, InnBucks or a bank card.
4. Get a digital copy to show at roadblocks and tollgates, plus a code to collect the physical copy at their insurer's branch.
5. See at a glance whether their insurance and licence are still valid, and get a reminder before either one runs out.

Version 1 covers **motor insurance and the ZINARA licence only**. Other kinds of insurance (medical, funeral, home and so on) come later.

The working name in the prototype is "Chengeta". That's a placeholder until you pick a name.

## 2. Screens and how a customer moves through them

_Updated 2026-11-29 to match Hilton's own design._

1. **Log in.** This is the first page. The username is the customer's **national ID number** and they choose their own **password**. New customers tap "Create account" and give their ID number, full name and phone number, then choose a password. There's also a "Forgot password?" link (see section 2a).
2. **My cars (profiles).** Each car the customer owns shows as its own profile, labelled with its **number plate**. They can add a car (plate, make, model, year, roughly what it's worth) or remove one. This page also has a **"Pay for someone else"** button (see step 2b).
   - **2b. Pay for someone else.** A landing page asks for **just the number plate**. The app looks the car up and already knows its ZINARA licence, radio licence and insurance details. It shows what's due and the **term options** (for example 4, 8 or 12 months) with the price for each. The payer picks a term and goes straight to the payment gateway. The owner's details stay hidden from the payer, apart from the car's make and model so they know it's the right car. The documents go to the owner by SMS, and the payer gets a receipt. Good for paying for a family member's or employee's car.
3. **Home (for the chosen car).** Shows whether the car's insurance and ZINARA licence are valid and until when. Then four options:
   1. **Pay ZINARA and radio licence.** Renew the vehicle licence and the ZBC radio licence together. The customer picks the period (for example 4, 8 or 12 months) and sees the fees and any late penalty.
   2. **Pay my current insurance.** Renew the policy they already have with their current insurer, at the price that insurer gives.
   3. **Do both at once.** Licence and insurance in one payment.
   4. **See other quotes.** Compare prices from other insurers for this same car: third party, third party fire and theft, or comprehensive. The list shows price, what's covered and the excess (what the customer pays themselves on a claim). They can switch insurer and pay right there.
4. **Checkout.** A summary of everything being paid for and the total, then EcoCash, InnBucks or card (through Paynow, as before).
5. **Digital copy.** Once payment goes through, the customer immediately gets a **digital copy** of their insurance certificate and licence. It's in the app, works offline, and is also sent by SMS/WhatsApp link. It has a **QR code** so police at a roadblock or staff at a ZINARA tollgate can scan it and check it's real.
6. **Collection code.** The customer also gets a **unique collection code** (for example `CHG-7K4P-29`). They show it at **any branch of the insurer they paid** to collect the physical certificate and licence disc. Branch staff look the code up on a simple web page we give them, confirm it, and mark it as collected so it can't be used twice.
7. **My documents.** All digital copies, receipts and collection codes for each car, and whether the physical copy has been collected yet.
8. **Reminders.** SMS and in-app reminders before the insurance or licence runs out.
9. **Help.** A WhatsApp chat button and a phone number for a real person.

There's also a separate **staff dashboard** (a website only your team uses) for checking orders, processing renewals, updating insurer prices, and the branch look-up page for collection codes.

### 2a. Things to watch with this design

- **ID numbers aren't secret.** Lots of people know someone's ID number, so the password does all the work of keeping an account safe. We'll require a decent password, lock the account for a while after several wrong tries, and send an SMS when someone logs in from a new phone.
- **Password reset needs the phone number.** If someone forgets their password, we send a one-time SMS code to the phone number saved on the account. That means we still need an SMS provider and a phone number at sign-up, even though login uses the ID number.
- **ID numbers are personal data.** We store them securely and only use them for the account and insurance paperwork. This is covered by the data protection steps in section 6.
- **Pay for someone else depends on the car already being in a database.** The number-plate lookup only works if we can get each car's details. At first that means cars already registered in our own app by their owners. Later, if ZINARA and the insurers give us access to their records, the lookup can cover any car in Zimbabwe. That access isn't a given, so it goes on the list in section 6.
- **When the car isn't found.** The app says so and offers two choices: renew just the ZINARA and radio licence by entering the vehicle class, or send the owner an SMS invite to join and complete the insurance themselves (insurance needs the owner's own details).
- **The digital copy has to be accepted officially.** Before we promise it works at roadblocks and tollgates, we need ZINARA and the police (ZRP) to confirm they accept a digital/QR copy. Until then the app tells people to carry the physical copy too.
- **Collection codes need the insurers on board.** Each insurer's branches must agree to honour the code and use our look-up page. This becomes part of each insurer agreement.
- **"Other quotes" means other insurers.** I've read "other insurance brokers" as other insurance companies, since your app is the broker. Tell me if you meant something else.

## 3. Key features

- **Quotes from several insurers.** At first, we load each insurer's price tables into the app ourselves, as agreed with them. The app then works out the price instantly. Later, if an insurer has an online system, we connect to it directly.
- **Third party vs comprehensive.** Third party is a fixed price set by each insurer for each type of vehicle. Comprehensive is usually a percentage of the car's value, with a minimum price. The app explains the difference in plain words.
- **ZINARA licence periods.** The customer picks the period, and the app shows the ZINARA fee for their vehicle class and any late-payment penalty. We confirm the exact periods, classes and fees with ZINARA before building this part.
- **One payment for everything.** Insurance and licence go in one basket and get paid in one go.
- **Payments through Paynow.** Paynow is a Zimbabwean payment company that takes EcoCash, InnBucks, OneMoney and Visa/Mastercard through one account. That means we build one payment connection instead of three. (We'll confirm with Paynow which wallets your merchant account can accept.)
- **Works on cheap phones and slow data.** Small screens, light pages, and the app keeps your documents even when you're offline.
- **Languages.** English first, with Shona and Ndebele added later.

## 4. Recommended way to build it (in plain terms)

- **One codebase for Android, iPhone and the web.** We use a tool called **Expo** (built on React Native). We write the app once, and it runs as an Android app, an iPhone app and a website. Most Zimbabweans use Android, so Android comes first. While we build, you can try each new version on your own phone using the free "Expo Go" app, with no app store needed.
- **A ready-made back end.** For storing accounts, cars, quotes and orders, we use **Supabase**. It's a hosted service that gives us a database, logins and file storage without running our own servers. It's free to start and cheap at small scale.
- **Payments via Paynow**, as above. We test with Paynow's practice mode first, so no real money moves until you're ready.
- **SMS** for password resets, new-phone alerts and reminders through a local bulk-SMS provider, with WhatsApp messages added later.
- **The code lives in your GitHub repo** (github.com/hilton7/insurance-app), so you always own it and can hand it to any developer.

Why this approach: it costs the least, it doesn't need servers to look after, and one codebase covers every phone.

## 5. Build stages

Each stage ends with something you can try on your phone and approve before the next one starts.

| Stage | What gets built | What you can try |
|---|---|---|
| 0. Prototype | Clickable mock-up with fake data | **Done** (link above) |
| 1. App skeleton | Log in with ID number and password (with reset by SMS), car profiles by number plate, home screen with the four options (fake data behind it) | Log in on your phone and add your own car |
| 2. Quotes | Insurer price tables, third party vs comprehensive, ZINARA fees, compare screen | Get real-looking quotes for your car |
| 3. Payments (practice mode) | Basket, checkout, Paynow in test mode, receipts | "Pay" without real money |
| 4. Staff dashboard and delivery | Orders list for staff, renewal processing, digital copies with QR code, collection codes and branch look-up page, pay for someone else, reminders | Place a test order and watch it through to "done" |
| 5. Pilot | Real insurers, real prices, live Paynow, a small group of real customers (friends, family) | Real purchases at small scale |
| 6. Launch | Google Play Store release, then Apple App Store | Public app |

Stages 1 to 4 can be built before all the business arrangements below are finished. Stage 5 can't start until they are.

**Start simple behind the scenes.** In the first version, staff complete the ZINARA renewal and the insurer paperwork by hand, using the dashboard and the insurers' and ZINARA's own systems. The customer still gets a smooth experience. As agreements and system access come through, we automate those steps one at a time.

## 6. What you need to arrange outside the code

These take the longest, so it's worth starting them now, alongside the building.

1. **Register the company.** A private limited company (Pvt Ltd), a ZIMRA tax number and a business bank account (US$ and ZiG).
2. **IPEC licence.** The Insurance and Pensions Commission (IPEC) licenses insurance brokers and agents. You'll need a broker licence (or to work under an existing licensed broker at first). Expect requirements such as a qualified principal officer, minimum capital, professional indemnity cover and fit-and-proper checks. Ask IPEC for their current broker checklist and fees.
3. **Agreements with insurers.** A signed broker or agency agreement with each insurer you want to list (aim for 3 to 5 at launch). Each agreement should cover commission rates, their price tables, how fast they issue certificates, who handles claims, whether they have an online system we can connect to, an agreement that their branches will honour our collection codes, and whether we can look up a car's current policy by number plate.
4. **ZINARA and police acceptance.** Ask ZINARA and ZRP to confirm they accept a digital/QR copy at tollgates and roadblocks.
5. **ZINARA access.** Find out how a broker can collect licence payments. You might become an approved ZINARA licensing agent yourself, or go through a partner insurer that already is one (many insurers are). Ask whether we can look up a vehicle's licence details by number plate (needed for "pay for someone else"). Confirm the licence periods, fees, penalties, whether a digital proof of licence is accepted, and how the physical licence disc reaches the customer (collect at a branch or delivered).
6. **ZBC radio licence.** The home screen sells it together with the ZINARA licence, so check with ZBC how agents collect it.
7. **Payment merchant account.** Open a Paynow merchant account in the company's name. It covers EcoCash, InnBucks and cards. Confirm the fees per payment and how fast money reaches your bank. You'll also need to agree how money flows: for example, whether customers pay you and you pass the premium to the insurer, or pay the insurer directly. IPEC has rules on this.
8. **Data protection.** Under the Cyber and Data Protection Act, register with POTRAZ as a data controller, and publish a privacy policy and terms of use in the app.
9. **SMS provider.** Open an account with a bulk-SMS company and register a sender name (for example "CHENGETA").
10. **App store accounts.** A Google Play developer account (one-off US$25), and later an Apple developer account (US$99 per year).
11. **Name and brand.** Pick the final app name, then check that the name and web address are free.

## 7. Decisions needed from you

- Approve this updated plan, or tell me what to change.
- Are you happy with the safety points in section 2a (strong password, reset by SMS to the saved phone number)?
- Do we keep "Chengeta" as the working name for now?

Once you approve, I'll start Stage 1.
