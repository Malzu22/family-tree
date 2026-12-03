# Family tree

A family tree that relatives fill in together. It is a static page (this repository) that signs people in and keeps the tree in a Firebase project.

## Who can do what

- **Admin**: the first person to sign in. Can change everything, lock any profile, lock the whole tree, remove relatives, and change the family code.
- **Relatives**: sign in, then enter the family code the admin gives them. They can add people and photos and fix details on profiles that are not locked.
- **Your own profile**: tap your frame and choose "This is me". You can then lock it so only you and the admin can change it.
- **Everyone else**: sees nothing, unless the admin turns on "Anyone with the link can look".

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page: layout, styles and the sign-in screen |
| `app.js` | Drawing, layout, saving, roles and locks |
| `config.js` | Which Firebase project the page talks to (identifiers, not secrets) |
| `firestore.rules` | The rules the database enforces. They are the real locks; the page only hides what the rules would refuse |
| `world.json`, `cities.json` | Map outline and city list for the "where everyone lives" map |

No family names, dates or photos are stored in this repository. They live in the Firebase database behind the sign-in.

## Changing the rules

Edit `firestore.rules`, then paste it into Firebase console → Firestore → Rules and publish.
