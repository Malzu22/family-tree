# Family tree

A family tree that relatives fill in together. It is a static page (this repository) that signs people in and keeps the tree in a Firebase project.

## Who can do what

- **Admin**: the first person to sign in. Can change everything, lock any profile, lock the whole tree, remove relatives, and change the family code.
- **Relatives**: sign in, then enter the family code the admin gives them. They can add people and photos and fix details on profiles that are not locked.
- **Your own profile**: tap your frame and choose "This is me". You can then lock it so only you and the admin can change it.
- **Everyone else**: sees nothing, unless the admin turns on "Anyone with the link can look".

## What the family can do

- Switch the whole site between English and Arabic (right to left, Arabic names on the frames).
- Ask "How are we related?" for any two people, with the Arabic word (عمّ، خال، ابن أخت).
- Send a relative a personal invite link that joins them and gives them their profile.
- Write stories on a person's page and record a voice (up to 90 seconds).
- Make a birthday or anniversary card to share.
- Watch each person's journey drawn across the map.
- Post family news with photos and comments.
- Suggest a change to a locked profile; its owner or the admin accepts it. "Recent changes" shows who changed what.
- Keep family recipes, each linked to the person who makes it.
- Run a full-screen slideshow of the tree and everyone's photos.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page: layout, styles and the sign-in screen |
| `app.js` | Drawing, layout, saving, roles and locks |
| `i18n.js` | The English / Arabic switch and every Arabic sentence |
| `kin.js` | Works out how two people are related, in both languages |
| `extras.js` | Invite links, stories and voices, news, recipes, suggestions, recent changes |
| `extras2.js` | Cards, the journey map, the slideshow |
| `extras.css` | Styles for the above, and the right-to-left layout |
| `easy.js` | The profile page, Find someone, and the How to use card |
| `places-ar.js` | Place names in Arabic |
| `art/` | Gold leaf, black paper, the ensō and the twelve zodiac figures, cut from the family's zodiac painting |
| `config.js` | Which Firebase project the page talks to (identifiers, not secrets) |
| `firestore.rules` | The rules the database enforces. They are the real locks; the page only hides what the rules would refuse |
| `world.json`, `cities.json` | Map outline and city list for the "where everyone lives" map |

## Where the extras are kept

They use only what `firestore.rules` already allows:

- News, comments, stories, recipes, suggestions and the change log are words kept in the writer's own `members/{uid}` document. Only the writer and the admin can change them; every member can read them.
- Photos for news and recipes, and voice recordings, are kept under `albums/m_{uid}/items`. `people/m_{uid}` is a hidden profile owned by that member; it exists only so the rules give them their own album.

No family names, dates or photos are stored in this repository. They live in the Firebase database behind the sign-in.

## Changing the rules

Edit `firestore.rules`, then paste it into Firebase console → Firestore → Rules and publish.
