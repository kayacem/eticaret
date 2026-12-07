import { useCms } from "../cms/CmsProvider";
import { useShop } from "../shop/ShopProvider";

export default function Contact() {
  const { brand, shop } = useShop();
  const { contact: c } = useCms();
  const wa = shop.contact.whatsapp || brand.whatsapp;
  const email = shop.contact.email || brand.email;
  const phone = (shop.contact.phone || wa.replace(/^90/, "0"));
  const address = shop.contact.address || c.address;
  const hours = shop.contact.hours || c.hours;
  return (
    <div className="px-5 md:px-8 py-14 max-w-xl">
      <p className="text-[11px] tracking-[0.2em] uppercase text-sage">{c.kicker || "İletişim"}</p>
      <h1 className="font-display text-4xl uppercase mt-2">{c.title || "Bize yazın"}</h1>
      {c.text && <p className="mt-6 text-mute leading-relaxed">{c.text}</p>}
      <p className="mt-6 text-mute leading-relaxed">
        {wa && (
          <>
            WhatsApp: <a className="underline" href={`https://wa.me/${wa}`}>{phone}</a>
            <br />
          </>
        )}
        {email && <>E-posta: {email}<br /></>}
        {shop.contact.phone && shop.contact.phone !== phone && (
          <>
            Tel: {shop.contact.phone}
            <br />
          </>
        )}
        {address && (
          <>
            {address}
            <br />
          </>
        )}
        {hours && (
          <>
            {hours}
          </>
        )}
      </p>
      {shop.contact.map && (
        <p className="mt-4">
          <a className="underline text-sage" href={shop.contact.map} target="_blank" rel="noreferrer">Harita</a>
        </p>
      )}
    </div>
  );
}
