import type { Settings } from "@/lib/types";

/**
 * Starting content. Taken from the current surya3startea.com website and the supplied packaging.
 * Everything here can be changed later from Admin → Content and Admin → Settings,
 * so you never need to edit code to change wording, contact details or policies.
 */

const privacy = `## What we collect
When you place an order we collect your name, phone number, delivery address, and optionally your email address and order notes. When you send an enquiry we collect your name, your phone number or email, and your message.

## How we use it
We use this information to confirm and deliver your order, to contact you about it, and to reply to your enquiries. If you tick the box at checkout, we also send you updates about your order on WhatsApp.

## Payments
This website does not collect card or bank details.

## Keeping and sharing your data
[To confirm: how long order records are kept, and whether any delivery or payment partners receive customer details.]

To ask us to correct or delete your details, contact us using the details on the Contact page.`;

const terms = `## Orders
An order placed on this website is a request to buy. It is confirmed only when Surya Foods contacts you to confirm it. We may decline or cancel an order, for example if an item is out of stock.

## Prices
Prices are shown in Indian rupees. [To confirm: whether prices include GST and other taxes.] Delivery charges, where they apply, are confirmed when we contact you.

## Product information
Product photographs show the packaging. Pack sizes, ingredients and other details are as printed on the pack you receive.

## Business orders
For bulk or business orders, please use the enquiry form.`;

const shipping = `## Delivery
[To confirm: areas delivered to, delivery charges, free-delivery threshold and expected delivery time.]

Until these are set, we confirm the delivery charge and timing with you when we call to confirm your order.

## Returns and refunds
[To confirm: return and refund policy, including what to do if a pack arrives damaged or incorrect.]

If there is a problem with your order, please contact us as soon as you receive it.`;

export const defaultSettings: Settings = {
  business: { name: "Surya 3 Star Tea", legalName: "Surya Foods", gstin: "", fssai: "", invoiceNote: "Thank you for choosing Surya 3 Star Tea." },
  billing: {
    gstEnabled: false,
    stateCode: "37",
    defaultGstRateBp: 500,
    defaultHsn: "0902",
    pricesIncludeGst: true,
    deliveryTaxable: true,
    roundOff: true,
    invoicePrefix: "SF",
    autoInvoiceOnConfirm: true,
    bankDetails: "",
    upiId: "",
    terms: "",
    lowStock: 5,
  },
  announcement: { enabled: false, text: "", href: "" },
  hero: {
    headline: "Premium and authentic tea from East Godavari",
    subhead:
      "The finest blends from Assam and Coonoor, loved in Rajahmundry, Anaparthy and Balabhadrapuram. Now you can order them online.",
    primaryLabel: "Shop the store",
    secondaryLabel: "Our story",
  },
  story: {
    since: 1990,
    headline: "Since 1990, one cup at a time",
    paragraphs: [
      "Since 1990, Surya 3 Star Tea has been delivering a better cup of tea. It began with just 9 kg of tea and has grown across Andhra Pradesh and Telangana, one household at a time.",
      "The tea comes from regions known for it: Coonoor and Ooty in the south, Guwahati in Assam, and Siliguri in West Bengal.",
    ],
  },
  founder: { name: "Suryanarayana Sarvasudhhi Garu", role: "Founder, Surya Foods", photo: "/images/founder.webp" },
  sourcing: [
    { place: "Coonoor and Ooty", region: "South India" },
    { place: "Guwahati", region: "Assam" },
    { place: "Siliguri", region: "West Bengal" },
  ],
  servedAreas: ["Rajahmundry", "Anaparthy", "Balabhadrapuram"],
  contact: {
    phone: "+91 94926 92222",
    email: "Sreesuryafoods262@gmail.com",
    addressLines: [
      "D.No.4-161/1,2,3, Kapavaram (V), Bikkavole (M)",
      "Balabhadrapuram to Rajanagaram, East Godavari dist",
      "Andhra Pradesh 533341",
    ],
    mapsUrl: "",
    whatsapp: "",
    hours: "",
  },
  social: { facebook: "", instagram: "", youtube: "" },
  delivery: { flatChargePaise: null, freeAbovePaise: null, note: "" },
  seo: {
    title: "Surya 3 Star Tea | Premium tea from East Godavari",
    description:
      "Surya 3 Star Tea offers premium quality tea in East Godavari, Rajahmundry, Anaparthy and Balabhadrapuram. Taste the authentic Assam and Coonoor teas of Surya Foods.",
    googleVerification: "",
    bingVerification: "",
  },
  faqs: [
    {
      q: "How do I place an order?",
      a: "Add teas to your cart and check out with your delivery details. We will call you to confirm the order, the delivery charge and how to pay.",
    },
    {
      q: "Do I pay on the website?",
      a: "Not yet. No payment is taken on this website. We confirm the payment with you when we call.",
    },
    {
      q: "How can I check my order?",
      a: "Use Track order with your order number and mobile number, or open the link you got after checkout.",
    },
    {
      q: "I want to buy in bulk for my shop or business.",
      a: "Please send a business enquiry from the Contact page and we will get back to you.",
    },
  ],
  policies: { privacy, terms, shipping, approved: false },
  messages: {
    placed:
      "Hi {name}, thank you for your order {order} from Surya 3 Star Tea (total {total}). We will call you shortly to confirm it. You can check it any time here: {track_url}",
    confirmed: "Hi {name}, your order {order} is confirmed. Total: {total}. Track it here: {track_url}",
    packed: "Hi {name}, your order {order} has been packed and will be shipped soon.",
    shipped: "Hi {name}, your order {order} is on its way. {shipment} Track it here: {track_url}",
    delivered: "Hi {name}, your order {order} has been delivered. Thank you for choosing Surya 3 Star Tea!",
    cancelled: "Hi {name}, your order {order} has been cancelled. If you have any questions, please call us on {phone}.",
  },
};
