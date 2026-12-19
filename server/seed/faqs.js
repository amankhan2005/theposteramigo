// The starting questions. After that, change them in Admin > FAQ.
// {{...}} shows the live value from Settings (client/src/utils/tokens.js). A question is hidden while one of its values is empty.
const list = {
  orders: [
    ['How do I place an order?', 'Right now we take orders on Instagram. Add the posters you like to your cart and choose your sizes. In the cart, tap "Order on Instagram": your list, with sizes, offers and the total, is copied for you. Paste it in a DM to [@theposteramigo](https://ig.me/m/theposteramigo) and we confirm your order, payment and delivery there.'],
    ['How can I pay?', 'Online with UPI, cards or netbanking through Razorpay. Posters from our shop can also be paid with Cash on Delivery.'],
    ['When is Cash on Delivery not available?', 'When your order has your own photos in it, as a poster or as polaroids. Those are made just for you, so they are paid online.'],
    ['Is there a minimum order?', 'Yes, {{minimum order}}, counted after offers. Your cart shows how much more to add.'],
    ['Can I cancel my order?', 'Yes, free of charge until printing starts. Message us with your order ID as soon as you can. [Read the refund policy](/policies/refunds)'],
  ],
  delivery: [
    ['Is delivery free?', 'Yes, on every order, anywhere in India.'],
    ['When do you dispatch my order?', 'We print and pack orders within {{dispatch time}}. Orders with your own photos can take {{custom extra time}} more, because we check every photo before printing.'],
    ['How long does delivery take?', 'Once dispatched, most orders arrive in {{delivery time}}. Remote pincodes can take a little longer.'],
    ['How do I track my order?', 'Open [Track order](/track-order) and enter your order ID and phone number. The tracking ID appears there when your order ships.'],
    ['How are the prints packed?', 'Flat or rolled in a protective cover, so they reach you without creases.'],
  ],
  sizes: [
    ['What is a pocket poster?', 'A small print, {{pocket size}}, about the size of a postcard. Every poster and every photo comes in Pocket for {{pocket price}}. Pin it on a desk, a mirror or a notebook, or keep it in your wallet. [See pocket posters](/pocket-posters)'],
    ['What sizes do you print?', '{{sizes}}. Every single poster comes in all of them. [See size guide](/faq#size-guide)'],
    ['What do the sizes cost?', '{{size prices}}. Frames are not included.'],
    ['What paper do you use?', '{{paper}}.'],
    ['How sharp will my print be?', 'The larger the poster, the larger the picture it needs. For your own photos we show the print quality of every size before you order.'],
    ['What is a split poster?', 'One wide design printed across three separate sheets. Hang them side by side with a small gap and the picture lines up.'],
  ],
  custom: [
    ['How do I print my own photo as a poster?', 'Upload it on the [Custom Print page](/custom), place it, choose a size and see it on a wall before you order. From {{price from}}.'],
    ['Which photos print well?', 'JPG, PNG or WebP photos up to 10 MB. Send the original, not a screenshot or a WhatsApp copy. We tell you if a photo is too small for a size.'],
    ['Can I choose the crop?', 'Yes. Drag, zoom and turn the photo. What you see inside the frame is what we print.'],
    ['Can I split my photo into panels?', 'Yes, across three A4 panels for {{custom split price}}.'],
    ['What happens to my photo?', 'We use it only to print your order, and never post or share it. Photos you do not order are deleted after {{unordered photo days}}, and photos of delivered orders after {{delivered photo days}}. [Read the privacy policy](/policies/privacy)'],
  ],
  polaroids: [
    ['What do I get in a pack?', '{{polaroid count}} polaroids of your own photos for {{polaroid price}}, delivered free. [Start your pack](/polaroids)'],
    ['How big are the polaroids?', '{{polaroid size}} each, with a white border and a thicker strip at the bottom.'],
    ['What if I have fewer than {{polaroid count}} photos?', 'Print some of them more than once. Set the copies yourself, or let us repeat your photos evenly until the pack has {{polaroid count}} prints.'],
    ['Can I add captions?', 'Yes, up to {{caption length}} characters on the bottom strip of each photo, in English or Hindi.'],
    ['Which photos can I use?', 'JPG, PNG, WebP or iPhone (HEIC) photos up to 10 MB each. A badge marks any photo that is too small to print sharply.'],
    ['Are my photos private?', 'Yes. We use them only to print your pack, and never post or share them. Photos you do not order are deleted after {{unordered photo days}}, and photos of delivered orders after {{delivered photo days}}.'],
  ],
  offers: [
    ['Which offers can I get?', '{{offers}}, on single posters of any size.'],
    ['How do I use an offer?', 'Just add posters. There is no code: your cart picks the mix that frees the most posters.'],
    ['Can I mix designs and sizes?', 'Yes. Any designs and sizes count together, and posters of your own photos count too.'],
    ['Which posters are free?', 'The lowest-priced ones in your cart.'],
    ['Do offers work on split sets?', 'Split sets have their own offers: {{split offers}}.'],
    ['Do offers work on pocket posters?', '{{pocket offers}}'],
    ['How is a wall from Build your wall priced?', 'All its posters together, less {{wall discount}}. Your own photos cost the same as posters. Combo offers do not apply on top, and a wall counts towards the minimum order. [Build your wall](/build-your-wall)'],
    ['Do offers work on polaroid packs?', 'No. A pack of {{polaroid count}} costs {{polaroid price}} and does not count as a poster. It does count towards the minimum order.'],
  ],
  returns: [
    ['My print is damaged or wrong. What now?', 'Tell us within 48 hours of delivery, with your order ID and clear photos of the print and the packaging. We send a free replacement, or refund you if we cannot replace it.'],
    ['Can I return a poster I do not like?', 'No. Every poster is printed for its order, so we do not take returns for a change of mind.'],
    ['Can I return custom posters or polaroids?', 'No, because they are made from your own photos. We replace them if they arrive damaged or misprinted.'],
    ['How do I get my refund?', 'Online payments go back to the way you paid within 5 to 7 working days. For Cash on Delivery we send it to your UPI ID or bank account. [Read the refund policy](/policies/refunds)'],
  ],
  creators: [
    ['Who can apply?', 'Any creator in India who likes posters and makes content. Small accounts are welcome too.'],
    ['When will I hear from you?', 'We review every application and contact you on WhatsApp or email within {{creator reply time}}.'],
    ['What do you do with my details?', 'We use them only to contact you about a collaboration. [Read the privacy policy](/policies/privacy)'],
  ],
};

export const faqs = Object.entries(list).flatMap(([topic, questions]) => questions.map(([question, answer], sortOrder) => ({ topic, question, answer, sortOrder, showOnHome: topic !== 'creators' })));
