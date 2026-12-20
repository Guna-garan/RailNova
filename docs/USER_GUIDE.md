# RailNova user guide

RailNova is a prototype. Timetables, seats, fares and train positions are **samples**, and payments use a **sandbox** with no real money. Every page that shows them says so.

## Getting started

Choose **Create account** and enter your name, email and a password of at least 10 characters with a letter and a number. We email you a link to confirm your address (in development, read it at http://localhost:8025). If you forget your password, choose **Forgot your password?** on the sign-in page; the link works once and expires in 60 minutes, and changing your password signs you out everywhere. You can use the site without an account to search trains and track them. You need an account to book, pay and see tickets.

## Finding a train

On the home page or **Book tickets**, type a station name or code and choose from the list (arrow keys and Enter work). Pick a date and choose **Search trains**. Use the filters for class, departure time and sorting. **View route and timetable** shows every stop.

Dates follow India Standard Time. If a same-day search is empty, RailNova explains that trains which have already left are hidden and offers a button to search the next day. The home page's popular journey links move to tomorrow after 18:00 IST, once the day's services have usually departed.

## Three kinds of ticket

- **Reserved:** choose a class and **Book**. Say how many passengers (up to 6). Your seats are held for 10 minutes. Enter each passenger's details, review the fare, and **Confirm booking**. Then pay. After payment you get seat numbers and a ticket.
- **Unreserved:** choose stations, single or return, ordinary or express, and the number of passengers. The fare is shown first. No seat is reserved.
- **Platform:** choose a station and up to 4 tickets. It lets you enter the station; it is not for travel.

## Paying

Choose **Pay**. This is a sandbox, so a panel lets you decide what the "payment company" reports: success, failure, or success with a lost confirmation. If something goes wrong, RailNova never invites a second payment while the first is unclear. Use **Check payment status**. If you pay and your seats were released meanwhile, you are refunded automatically.

## Your ticket

Open it from your dashboard. It shows everything in words, a QR code for station staff, and your ticket number and booking reference in large type if the code cannot be shown or scanned. **Read ticket aloud** reads it to you. Saved tickets are still available without a connection, marked with the time they were saved.

## Cancelling and refunds

Open the booking and choose **Cancel this booking**. For a paid reserved ticket before departure, the refund amount is shown first (the total minus a 10 percent prototype charge). Unreserved and platform tickets cannot be cancelled.

## FastPass (Tatkal preparation)

On the results page choose **Prepare FastPass for Tatkal** for a class. Save up to 4 passengers. The plan page counts down to the opening time (the day before travel; 10:00 for AC classes and 11:00 for others in this prototype). When it opens, confirm your password again, review your passengers and pay. FastPass does not skip queues, checks or railway rules, and it never books or pays for you.

## Tracking

**Track a train** shows where a train is as a sentence, then a list of stations. Open the map or the 3D view only if you want them; everything is also written out. The 2D map draws the route line, station names and the train marker, with **Zoom in**, **Zoom out**, **Follow the train** and **Show the whole route** buttons; when the map has keyboard focus, the arrow keys pan and `+` / `-` zoom. Each train is labelled by source: **live** when an authorised feed has pushed a position, or **simulation** when the page falls back to the timetable. A mixed board labels every row separately.

## Help centre

Open **Passenger assistance** in the footer (or go to `/help`) for booking, payment, Tatkal, tracking, accessibility and data questions. The sections have direct links, so `How Tatkal works` takes you straight to that answer.

## Accessibility and languages

Choose **Accessibility** at the top of any page: larger text, high contrast, reduce motion, light appearance (on by default; switch it off for the dark theme), language (English, Tamil, Hindi), spoken announcements and speaking speed.

## Voice assistant

Choose **Voice assistant**. Type or, if your browser supports it and you agree, speak: "Search trains from Chennai to Madurai", "Show my upcoming journeys", "Track my train", "Read my ticket details", "What is my departure time?". It shows what it understood and waits for you to choose **Do it**. Voice can only open pages and read information aloud. Booking, paying and cancelling are always done on screen.

## Notifications

The bell shows unread notices about bookings, payments, refunds and upcoming journeys. Email and push notifications are not available yet.

## Staff

Administrators and support staff see **Admin**: overview, bookings, payments, users, trains and runs, stations, fare settings, audit log and system health. Support staff can look but not change.
