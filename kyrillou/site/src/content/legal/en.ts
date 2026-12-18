import type { Legal } from './index.ts'
import { getDict } from '../../i18n/index.ts'
import { euro } from '../../b/shop/money.ts'
import { DELIVERY_FEE_EUR, SHOP } from '../../lib/shop.ts'

const t = getDict('en')
const fee = euro('en', DELIVERY_FEE_EUR)
const address = 'Nikodimou Mylona 24–28, 8046 Paphos, Cyprus'

const en: Legal = {
  ui: {
    nav: 'Legal information',
    contact: 'Contact',
    address,
    phone: 'Phone',
    email: 'Email',
    vat: 'VAT number',
    registration: 'Registration number',
    updated: 'Last updated {date}',
    agree: 'By paying, you accept our terms of sale. You have 14 days to change your mind. Read more:',
  },
  email: {
    subject: 'Your Kyrillou Eyecare order {ref}',
    thanks: 'Thank you for your order. This email confirms it: please keep it.',
    order: 'Order {ref}, {date}',
    shipTo: 'We deliver it to:',
    country: 'Cyprus',
    pickup: "Pick it up at the shop: {address}, during opening hours. We'll let you know when it's ready.",
    soldOut: 'This frame sold out just before your payment arrived. We will refund it in full, or contact you if we can find another.',
    cancel: 'Changed your mind? You can cancel within 14 days of receiving your frames, here:',
    test: 'This was a test payment: nothing was charged and nothing will be sent.',
  },
  withdraw: {
    link: 'Withdraw from contract here',
    title: 'Withdraw from contract',
    description: 'Cancel an order online within 14 days of receiving it, without giving a reason.',
    intro: 'Fill in the form, check what you are sending, then confirm. We email you a confirmation straight away.',
    name: 'Your name',
    email: 'Your email address',
    emailHint: 'We send the confirmation here.',
    order: 'Order number',
    orderHint: 'It is in your order email, like KE-1A2B3C4D. No number? Write the date and what you ordered.',
    frames: 'Which frames are you returning?',
    framesHint: 'Leave this empty to cancel the whole order.',
    next: 'Continue',
    check: 'Check what you are sending',
    statement: 'I hereby give notice that I withdraw from my contract of sale of the following goods: {frames}.',
    whole: 'the whole order',
    to: 'To',
    orderLabel: 'Order',
    nameLabel: 'Name',
    emailLabel: 'Confirmation to',
    edit: 'Change',
    confirm: 'Confirm withdrawal',
    sending: 'Sending…',
    done: 'Your withdrawal is received',
    at: 'Received on {date} at {time}, Cyprus time.',
    emailed: 'We have emailed a confirmation to {email}.',
    notEmailed: "We couldn't email you a confirmation, so take a screenshot of this page now: it isn't shown again.",
    then: 'Now send the frames back to the shop, or bring them in, within 14 days. We refund you within 14 days of today.',
    tooMany: "We can't take more cancellations online today. Email us, call us or come to the shop instead: it counts just the same.",
    failed: "Your withdrawal didn't go through. Check your internet connection and try again, or email or call us.",
    required: 'Fill this in.',
    badEmail: 'Check this email address.',
    ackSubject: 'We received your withdrawal from contract',
    ackIntro: 'We received your withdrawal on {date} at {time}, Cyprus time. This is what you sent:',
    ackNotYou: "If you didn't send this, reply to this email and tell us.",
  },
  returns: {
    title: 'Delivery and returns',
    description: 'Delivery anywhere in Cyprus, free pick-up at the shop in Paphos, and 14 days to change your mind.',
    sections: [
      {
        h: 'Delivery in Cyprus',
        body: [
          `Delivery anywhere in Cyprus costs ${fee} per order, however many frames you order. We send your order within 1–2 working days of your payment, and it arrives 1–3 working days after that.`,
          'We deliver only within Cyprus.',
        ],
      },
      {
        h: 'Pick-up at the shop',
        body: [`Pick-up is free, at ${address}, during opening hours. We'll let you know when your order is ready.`],
      },
      {
        h: 'Changed your mind? You have 14 days',
        body: [
          'You can cancel your order within 14 days, without giving a reason.',
          'The 14 days start on the day you receive your frames, or collect them at the shop. If your order comes in more than one parcel, they start on the day you receive the last one.',
        ],
      },
      {
        h: 'How to cancel',
        body: [
          "Tell us that you are cancelling before the 14 days are up. The quickest way is our online form: fill it in and we email you a confirmation straight away. You can also contact us using the details at the end of this page, or come to the shop. You can use the model cancellation form below, but you don't have to. It is enough to send your message before the 14 days are up.",
          { action: 'withdraw' },
        ],
      },
      {
        h: 'Sending the frames back',
        body: [
          'Send the frames back to the shop, or bring them in, within 14 days of telling us you are cancelling. You pay the cost of sending them back. Please pack them well and keep proof that you sent them.',
          'You may handle a frame as you would in a shop, to see how it looks and fits. If it has been worn beyond that, or is scratched or damaged, we may take the loss in value off your refund.',
        ],
      },
      {
        h: 'Your refund',
        body: [
          'We refund everything you paid, including the delivery fee, within 14 days of the day you tell us you are cancelling. We may wait until the frames are back with us, or until you show us proof that you sent them, whichever comes first.',
          'We refund to the card you paid with, at no cost to you.',
        ],
      },
      {
        h: 'Faulty or not as described: 2-year guarantee',
        body: [
          "Every frame comes with the 2-year legal guarantee. If a frame is faulty, isn't as described, or arrives damaged, contact us: we will repair or replace it, and if neither is possible, lower the price or refund you. This is in addition to your 14 days to change your mind.",
        ],
      },
      {
        h: 'Model cancellation form',
        body: [
          'Complete and return this form only if you wish to withdraw from the contract.',
          {
            form: [
              `To: ${SHOP.name}, ${address}${SHOP.email ? `, ${SHOP.email}` : ''}`,
              'I/We (*) hereby give notice that I/We (*) withdraw from my/our (*) contract of sale of the following goods:',
              'Ordered on (*) / received on (*):',
              'Name of consumer(s):',
              'Address of consumer(s):',
              'Signature of consumer(s) (only if this form is sent on paper):',
              'Date:',
              '(*) Delete as appropriate.',
            ],
          },
        ],
      },
      {
        h: 'Questions and complaints',
        body: [
          "If something isn't right, contact us first and we will do our best to put it right. You can also contact the Consumer Protection Service (helpline 1429, consumer.gov.cy).",
        ],
      },
    ],
  },
  terms: {
    title: 'Terms of sale',
    description: 'Who we are, how ordering and payment work, delivery, and your rights when you buy from our online shop.',
    sections: [
      {
        h: 'Who we are',
        body: [`This online shop is run by ${SHOP.name}, an optician at ${address}. Our contact details and VAT number are at the end of this page.`],
      },
      {
        h: 'What we sell',
        body: [
          'New, genuine frames from the brands in our shop, each as described on its page: brand, model, colour and size.',
          "Prescription lenses aren't sold online. For an eye test and lenses, visit the shop.",
        ],
      },
      {
        h: 'Prices',
        body: [
          `Prices are in euros and include VAT. Delivery anywhere in Cyprus costs ${fee} per order, and pick-up at the shop is free. You see the full total, including delivery, before you pay.`,
        ],
      },
      {
        h: 'How to order',
        body: [
          {
            steps: [
              'Add frames to your basket.',
              "In your basket, check the frames and quantities, and change or remove any you don't want.",
              `Choose “${t.checkout.ship}” or “${t.checkout.pickup}”.`,
              'On the secure payment form, enter your details and card, check the total, and press “Pay”.',
              'The order page confirms your order, and we email you a confirmation to keep.',
            ],
          },
          'Until you press “Pay”, you can correct anything: go back to your basket to change the frames, and change your details on the payment form.',
          'You can order in English, Greek or Russian.',
        ],
      },
      {
        h: 'Payment and your contract',
        body: [
          'You pay by card. Payments are handled by Stripe, our payment provider. We never see or store your card details.',
          'Your order is accepted, and our contract with you is made, when your payment goes through. While you pay, we hold the frames for you. If a frame still sells out before your payment arrives, we tell you and refund it in full.',
        ],
      },
      {
        h: 'Delivery',
        body: [
          'We send your order within 1–2 working days of payment, and it arrives 1–3 working days after that, anywhere in Cyprus. Pick-up orders wait for you at the shop.',
          { to: 'returns' },
        ],
      },
      {
        h: 'Changing your mind',
        body: [
          'You have 14 days from the day you receive or collect your frames to cancel your order, without giving a reason. You pay the cost of sending the frames back, and we refund everything you paid, including delivery.',
          { to: 'returns' },
        ],
      },
      {
        h: 'Guarantee',
        body: ["Every frame comes with the 2-year legal guarantee, for faults and for anything that isn't as described."],
      },
      {
        h: 'Your order record',
        body: ["We keep a record of every order. Ask us, and we'll send you a copy."],
      },
      {
        h: 'The law',
        body: [
          'These terms are governed by the law of Cyprus. Nothing in them limits your rights as a consumer.',
          'We may update these terms. The terms in force on the day you order apply to your order.',
        ],
      },
    ],
  },
  privacy: {
    title: 'Privacy policy',
    description: 'What personal data we collect when you visit or order, why, who handles it for us, how long we keep it, and your rights.',
    sections: [
      {
        h: 'Who is responsible',
        body: [`${SHOP.name}, ${address}, is responsible for your personal data. Our contact details are at the end of this page.`],
      },
      {
        h: 'When you visit',
        body: [
          "We don't use advertising or analytics cookies, and we don't track you.",
          "Your basket is kept only on your own device, in your browser's storage, until you order or empty it.",
          'Our hosting provider records technical details, such as your IP address, when you visit. We need them to run the website and keep it secure, which is our legitimate interest.',
        ],
      },
      {
        h: 'When you order',
        body: [
          'We collect:',
          { list: ['your name, email address and phone number', 'your delivery address, if you choose delivery', 'what you ordered, what you paid, and the status of your order'] },
          'We use them to deliver your order, to contact you about it, and to handle any return or guarantee claim: we need them to carry out our contract with you. The law also requires us to keep records of sales for tax.',
          "You enter your card details on Stripe's secure payment form. We never see or store your card number. Stripe may use cookies on the payment form to prevent fraud.",
        ],
      },
      {
        h: 'When you cancel online',
        body: [
          'If you cancel with our online form, we keep your name, email address and order number, what you wrote, and when we received it. We use them to handle your cancellation and refund, and to show when you cancelled: the law requires us to.',
        ],
      },
      {
        h: 'Who handles your data for us',
        body: [
          {
            list: [
              'Stripe: card payments',
              'Supabase: our records of orders, cancellations and stock',
              'Resend: sends the emails about your order or cancellation, to you and to us',
              'Vercel: hosts this website',
              'our courier: your name, address and phone number, to deliver your order',
            ],
          },
          "They may use your data only to provide their service to us. Where a provider handles data outside the European Union, it is protected by the safeguards the GDPR requires, such as the EU's standard contractual clauses.",
          "We never sell your data, and we don't use it for marketing.",
        ],
      },
      {
        h: 'How long we keep it',
        body: ['We keep records of orders and cancellations for as long as Cypriot tax and accounting law requires, and then delete them.'],
      },
      {
        h: 'Your rights',
        body: [
          'You can ask us for a copy of your personal data, and ask us to correct or delete it, to limit or stop how we use it, or to send it to you in a portable format. Records the law requires us to keep, we keep.',
          'If you think we have mishandled your data, you can complain to the Commissioner for Personal Data Protection (gov.cy/dataprotection).',
        ],
      },
    ],
  },
}

export default en
