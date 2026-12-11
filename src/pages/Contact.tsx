import AskQuestionForm from "../components/AskQuestionForm";
import Breadcrumb from "../components/Breadcrumb";
import { useCms } from "../cms/CmsProvider";
import { useShop } from "../shop/ShopProvider";

export default function Contact() {
  const { brand, shop } = useShop();
  const { contact: c } = useCms();
  const wa = shop.contact.whatsapp || brand.whatsapp;
  const email = shop.contact.email || brand.email;
  const phone = shop.contact.phone || (wa ? wa.replace(/^90/, "0") : "");
  const address = shop.contact.address || c.address;
  const hours = shop.contact.hours || c.hours;
  const inv = shop.invoice;
  return (
    <div className="px-5 md:px-8 py-14 max-w-xl">
      <Breadcrumb items={[{ to: "/", label: "Ana sayfa" }, { label: c.title || "İletişim" }]} />
      <p className="text-[11px] tracking-[0.2em] uppercase text-sage">{c.kicker || "İletişim"}</p>
      <h1 className="font-display text-4xl uppercase mt-2">{c.title || "Bize yazın"}</h1>
      {c.text && <p className="mt-6 text-mute leading-relaxed whitespace-pre-line">{c.text}</p>}
      <div className="mt-6 text-mute leading-relaxed space-y-1">
        {inv.title && <p className="text-forest font-medium">{inv.title}</p>}
        {inv.taxOffice && inv.taxNo && (
          <p>
            {inv.taxOffice} V.D. {inv.taxNo}
          </p>
        )}
        {inv.tradeReg && <p>Tic. Sic. No: {inv.tradeReg}</p>}
        {address && <p className="whitespace-pre-line">{address}</p>}
        {phone && (
          <p>
            Tel: {phone}
          </p>
        )}
        {wa && (
          <p>
            WhatsApp: <a className="underline" href={`https://wa.me/${wa}`}>{phone || wa}</a>
          </p>
        )}
        {email && <p>E-posta: {email}</p>}
        {hours && <p>{hours}</p>}
      </div>
      {shop.contact.map && (
        <p className="mt-4">
          <a className="underline text-sage" href={shop.contact.map} target="_blank" rel="noreferrer">Harita</a>
        </p>
      )}
      <div className="mt-10">
        <AskQuestionForm />
      </div>
    </div>
  );
}
