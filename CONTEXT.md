# Currently Reading Frame

A browser-only tool that turns a profile photo and a book cover into a chat avatar announcing what the user is currently reading.

## Language

**Avatar**:
The finished square image the user downloads or copies and uploads to Slack, Teams, etc.
_Avoid_: Output, export, result

**Photo**:
The user's own profile picture, which fills the whole Avatar behind the Frame.
_Avoid_: Profile picture, background, image

**Cover**:
The picture of the book the user is currently reading, shown in portrait (2:3) inside the Tab.
_Avoid_: Book picture, book image, thumbnail

**Frame**:
Everything drawn over the Photo: the Band, Tab, Cover and text.
_Avoid_: Border, overlay, template

**Band**:
The solid coloured strip across the bottom of the Avatar that holds the Label and Title.
_Avoid_: Bar, footer, banner

**Tab**:
The raised part of the Band, with rounded top corners, that surrounds the Cover.
_Avoid_: Bump, notch, pocket

**Label**:
The main text in the Band, "Currently reading" by default.
_Avoid_: Caption, heading, band text

**Title**:
The optional book title shown under the Label.
_Avoid_: Subtitle, book name

**Placeholder**:
The stand-in drawn when no Photo or no Cover has been uploaded.

## Relationships

- An **Avatar** is one **Photo** with one **Frame** drawn over it
- A **Frame** has exactly one **Band**, one **Tab** and one **Cover** (or its **Placeholder**)
- The **Tab** and **Cover** sit together on one side (left or right); the **Label** and **Title** sit on the other

## Example dialogue

> **Dev:** "If the user swaps the **Cover**, does the **Photo** framing reset?"
> **Domain expert:** "No — only uploading a new **Photo** resets zoom and pan. Changing books should take seconds."

## Flagged ambiguities

- "Frame" was used to mean both the whole Avatar and just the drawn decoration — resolved: **Frame** is only the decoration over the **Photo**.
