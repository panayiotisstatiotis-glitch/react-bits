# Constantina's introduction and children's myopia, on site B

Preview (private): https://claude.ai/artifact/9d5CAmQ5uaGYig37FtoY9T

Approved by the user and built on 24 December 2026. The English and Russian texts still wait for the shop's check.

**Intent.** Show visitors why they can trust Constantina, and tell parents that the shop helps slow a child's myopia, which the site never mentions today. This reading was put to the user and not corrected.

**Goal.** The two Greek texts the owner sent, on B's home page, in Greek, English and Russian.

**Not part of this.** A separate myopia page, a booking button, new menu items, a photo for the myopia section, or any change to site A.

**Would make it a failure.** Credentials that differ from what was sent, or claims the owner didn't make.

## Constraints

- The owner's brief: real photos only, credentials exactly as written, no invented quotes.
- The Greek is as sent. Only the capitals inside the myopia heading change, to match the site's other headings.
- Nothing moves and nothing waits on a script: both sections are plain HTML.

## Approaches

Where the myopia text goes (the user picked the first):

1. **Its own block on the home page, right after Constantina.** The whole text fits; the page gets longer.
2. A fifth service in her panel. Shortest, but the lens brands and the referral note don't fit.
3. Its own page. Better for Google, but nearly empty with this much text.

How it looks, shown as mockups (the user picked the third):

1. Text: a plain list of the lenses. Calm, easy to scroll past.
2. Blur: the word ΜΥΩΠΙΑ going out of focus above the text. Longest on phones.
3. **Lenses: the three products as round, gold-rimmed lenses.** More about the products than the child.

## Design

**Constantina's panel** (`src/b/Optometrist.tsx`)

- Her full name is the heading, in place of "Constantina, your optometrist". Under it, in gold, her title and qualifications.
- Then the bold line, then the paragraph.
- The closing sentence sits under her photo on computers and tablets, beside the four services. On phones it follows the paragraph.
- The four services stay as they are.
- Fixes a fault on the live site: between 768 and about 912px (an iPad held upright) the services sit in two columns that are too narrow, so words run into each other. They go to one column from 768 to 1023px, with a smaller photo and smaller gaps.

**Myopia panel** (new, straight after hers, in the same lacquered style)

- Heading. On the Greek page only, "Myopia Management" in gold under it: on the English page it would repeat the heading.
- The paragraph for parents: beside the heading from 1024px, under it below that.
- The bold line, then the three lenses. From 640px they are three large circles in a row with the names inside. On phones they are three rows, each a small circle with the names beside it.
- The last paragraph closes the panel.

## Texts

Both in the site's dictionaries. `optometrist.title` stays, because site A still uses it.

| Key | Greek (as sent) | English | Russian |
| --- | --- | --- | --- |
| `optometrist.name` | Κωνσταντίνα Κυρίλλου Τσόκκα | Constantina Kyrillou Tsokka | Константина Кириллу Цокка |
| `optometrist.role` | Οπτομέτρης \| BSc (Hons), MCOptom | Optometrist \| BSc (Hons), MCOptom | Оптометрист \| BSc (Hons), MCOptom |
| `optometrist.lead` | Επιστημονική κατάρτιση, διεθνής κλινική εμπειρία και προσωπική φροντίδα από το 1998. | Scientific training, international clinical experience and personal care since 1998. | Научная подготовка, международный клинический опыт и личная забота с 1998 года. |
| `optometrist.about` | Με περισσότερα από 25 χρόνια επαγγελματικής εμπειρίας, σπουδές και κλινική εκπαίδευση στη Μεγάλη Βρετανία, προσφέρουμε υπηρεσίες οπτομετρίας υψηλών προδιαγραφών, συνδυάζοντας την επιστημονική γνώση με την προηγμένη τεχνολογία και την εξατομικευμένη φροντίδα. | With more than 25 years of professional experience, and studies and clinical training in Great Britain, we offer optometry services to a high standard, combining scientific knowledge with advanced technology and personalised care. | Более 25 лет профессионального опыта, учёба и клиническая подготовка в Великобритании. Мы оказываем услуги оптометрии высокого уровня, сочетая научные знания с передовыми технологиями и индивидуальным подходом. |
| `optometrist.promise` | Για εμάς, η φροντίδα της όρασής σας δεν είναι απλώς επάγγελμα. Είναι δέσμευση. | For us, caring for your eyesight isn't just a profession. It's a commitment. | Для нас забота о вашем зрении — не просто профессия. Это обязательство перед вами. |
| `myopia.title` | Διαχείριση παιδικής μυωπίας | Myopia management for children | Контроль близорукости у детей |
| `myopia.term` | Myopia Management | (none) | (none) |
| `myopia.intro` | Με την επιστημονική μας κατάρτιση και εμπειρία, παρέχουμε εξειδικευμένες συμβουλές στους γονείς και εξατομικευμένες λύσεις για την επιβράδυνση της εξέλιξης της παιδικής μυωπίας. | With our scientific training and experience, we give parents specialist advice and offer personalised solutions to slow the progression of myopia (short-sightedness) in children. | Благодаря научной подготовке и опыту мы даём родителям профессиональные консультации и подбираем индивидуальные решения, чтобы замедлить развитие близорукости у детей. |
| `myopia.have` | Διαθέτουμε ειδικούς οφθαλμικούς φακούς με κλινικά τεκμηριωμένη αποτελεσματικότητα: | We offer special spectacle lenses backed by clinical evidence: | У нас есть специальные очковые линзы с клинически подтверждённой эффективностью: |
| `myopia.care` | Προσφέρουμε υπεύθυνη καθοδήγηση, τακτική παρακολούθηση και παραπομπή σε οφθαλμίατρο όπου κρίνεται απαραίτητο. | We offer responsible guidance, regular follow-up and referral to an ophthalmologist where needed. | Мы ответственно консультируем, регулярно наблюдаем ребёнка и при необходимости направляем к врачу-офтальмологу. |

The lenses are the same in every language: HOYA MiYOSMART®, ZEISS MyoCare®, ESSILOR Stellest®.

The English and Russian are drafts for the shop to check: above all the spelling of her name, and "(short-sightedness)", which was added for English readers.

Non-breaking spaces, as elsewhere on the site: "από το 1998", "since 1998", "с 1998 года", and after one-letter Russian prepositions.

## Checks

- Each language shows its own texts on the home page, in this order: Constantina, myopia, reviews.
- Nothing is cut off or overlaps at 320, 390, 768, 820, 1023 and 1280px in any language. The tablet check has to fail on today's panel first.
- Every existing test still passes. The one that expects "Constantina, your optometrist" in B's panel changes to her full name.

## Left to the builder

Component and class names, and how the tests are written.
