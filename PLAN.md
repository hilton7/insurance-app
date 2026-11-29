# Plan: Motor Insurance + ZINARA Licence App (Version 1)

_Status: draft for Hilton to approve. Nothing gets built until it's approved._

## 1. What the app does

People in Zimbabwe use the app on their phone to:

1. Compare motor insurance prices from several insurers and buy one.
2. Renew their ZINARA vehicle licence, in the same purchase as their insurance or on its own.
3. Pay with EcoCash, InnBucks or a bank card.
4. See at a glance whether their insurance and licence are still valid, and get a reminder before either one runs out.

Version 1 covers **motor insurance and the ZINARA licence only**. Other kinds of insurance (medical, funeral, home and so on) come later.

The working name in the prototype is "Chengeta". That's a placeholder until you pick a name.

## 2. Screens and how a customer moves through them

This follows the clickable prototype you already have: https://claude.ai/artifact/UQnHrhFrxPUEtbMMF2mMdC

1. **Welcome and log in.** The customer types their phone number and gets a one-time SMS code. No password to forget.
2. **My vehicles.** The customer adds a car by number plate, plus make, model, year and roughly what it's worth. They can save more than one car and pick which one they're working on.
3. **Home (for the chosen car).** Two status cards: Insurance (valid until a date, or expired) and ZINARA licence (valid until a date, or expired). Four big buttons:
   - Check status / validity
   - Renew ZINARA
   - Renew insurance
   - Get a new quote
4. **Get a quote.**
   - Choose cover type: **Third party** (the legal minimum), **Third party, fire and theft**, or **Comprehensive**.
   - Choose how long: for example 4, 8 or 12 months, lined up with ZINARA's licence periods.
   - Tick "Add ZINARA licence" (ticked by default) and, if we offer it, the ZBC radio licence that's often paid at the same time.
5. **Compare quotes.** A list of insurers with price, what's covered, excess (what the customer pays themselves on a claim) and a short rating. Sort by cheapest. Tap one to see full details.
6. **Checkout.** A summary of everything being bought (insurance + licence + any fees), the total in US$ (and ZiG if we support it), and payment options: EcoCash, InnBucks, card.
7. **Payment confirmation.** "Paid" screen with a reference number. The insurance certificate arrives as a PDF in the app and by SMS/WhatsApp link. The screen also explains how the customer gets their ZINARA licence disc (see section 6).
8. **My documents.** All certificates, receipts and licence details for each car, ready to show at a roadblock.
9. **Reminders.** SMS and in-app reminders 30 days, 7 days and 1 day before insurance or the licence expires.
10. **Help.** A WhatsApp chat button and a phone number for a real person.

There's also a separate **staff dashboard** (a website only your team uses) for checking orders, processing ZINARA renewals, uploading documents and updating insurer prices.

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
- **SMS** for login codes and reminders through a local bulk-SMS provider, with WhatsApp messages added later.
- **The code lives in your GitHub repo** (github.com/hilton7/insurance-app), so you always own it and can hand it to any developer.

Why this approach: it costs the least, it doesn't need servers to look after, and one codebase covers every phone.

## 5. Build stages

Each stage ends with something you can try on your phone and approve before the next one starts.

| Stage | What gets built | What you can try |
|---|---|---|
| 0. Prototype | Clickable mock-up with fake data | **Done** (link above) |
| 1. App skeleton | Real login by SMS code, add/save vehicles, home screen with status cards (fake data behind it) | Log in on your phone and add your own car |
| 2. Quotes | Insurer price tables, third party vs comprehensive, ZINARA fees, compare screen | Get real-looking quotes for your car |
| 3. Payments (practice mode) | Basket, checkout, Paynow in test mode, receipts | "Pay" without real money |
| 4. Staff dashboard and delivery | Orders list for staff, ZINARA renewal processing, upload of certificates and licence details, customer documents screen, reminders | Place a test order and watch it through to "done" |
| 5. Pilot | Real insurers, real prices, live Paynow, a small group of real customers (friends, family) | Real purchases at small scale |
| 6. Launch | Google Play Store release, then Apple App Store | Public app |

Stages 1 to 4 can be built before all the business arrangements below are finished. Stage 5 can't start until they are.

**Start simple behind the scenes.** In the first version, staff complete the ZINARA renewal and the insurer paperwork by hand, using the dashboard and the insurers' and ZINARA's own systems. The customer still gets a smooth experience. As agreements and system access come through, we automate those steps one at a time.

## 6. What you need to arrange outside the code

These take the longest, so it's worth starting them now, alongside the building.

1. **Register the company.** A private limited company (Pvt Ltd), a ZIMRA tax number and a business bank account (US$ and ZiG).
2. **IPEC licence.** The Insurance and Pensions Commission (IPEC) licenses insurance brokers and agents. You'll need a broker licence (or to work under an existing licensed broker at first). Expect requirements such as a qualified principal officer, minimum capital, professional indemnity cover and fit-and-proper checks. Ask IPEC for their current broker checklist and fees.
3. **Agreements with insurers.** A signed broker or agency agreement with each insurer you want to list (aim for 3 to 5 at launch). Each agreement should cover commission rates, their price tables, how fast they issue certificates, who handles claims, and whether they have an online system we can connect to.
4. **ZINARA access.** Find out how a broker can collect licence payments. You might become an approved ZINARA licensing agent yourself, or go through a partner insurer that already is one (many insurers are). Confirm the licence periods, fees, penalties, whether a digital proof of licence is accepted, and how the physical licence disc reaches the customer (collect at a branch or delivered).
5. **ZBC radio licence (optional).** If you want to sell this alongside the ZINARA licence, check with ZBC how agents collect it.
6. **Payment merchant account.** Open a Paynow merchant account in the company's name. It covers EcoCash, InnBucks and cards. Confirm the fees per payment and how fast money reaches your bank. You'll also need to agree how money flows: for example, whether customers pay you and you pass the premium to the insurer, or pay the insurer directly. IPEC has rules on this.
7. **Data protection.** Under the Cyber and Data Protection Act, register with POTRAZ as a data controller, and publish a privacy policy and terms of use in the app.
8. **SMS provider.** Open an account with a bulk-SMS company and register a sender name (for example "CHENGETA").
9. **App store accounts.** A Google Play developer account (one-off US$25), and later an Apple developer account (US$99 per year).
10. **Name and brand.** Pick the final app name, then check that the name and web address are free.

## 7. Decisions needed from you

- Approve this plan, or tell me what to change.
- Do we keep "Chengeta" as the working name for now?
- Is Android-first with Expo OK?

Once you approve, I'll start Stage 1.
