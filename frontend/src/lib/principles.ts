// Typed copy of /PRINCIPLES.md (repo root), which stays the source of truth. Update both together;
// src/lib/principles.test.ts fails if this drifts from the markdown.
// NOTE: Mongolian is AI-drafted, needs review by a native speaker before publishing (same note as PRINCIPLES.md).
export interface Principles {
  title: string;
  intro: string;
  didTitle: string;
  did: { t: string; d: string }[];
  redTitle: string;
  red: string[];
  outro: string;
}

export const PRINCIPLES: { en: Principles; mn: Principles } = {
  en: {
    title: "Naro Principles",
    intro: "Naro builds software that helps people in Mongolia run mines, protect the environment, respond to disasters and deliver public services more safely. We build it for the public good. Trust in Naro must be something anyone can check, not something we ask for.",
    didTitle: "What we do",
    did: [
      { t: "Humans decide.", d: "Our AI explains and recommends. It never acts on its own. A named person approves or rejects every recommendation, and that decision is recorded." },
      { t: "Every access has a purpose.", d: "No one sees data without saying why. Data is only usable for the purposes it was collected for." },
      { t: "Every access is recorded.", d: "Every read, search, export and change is written to a log that cannot be edited or deleted." },
      { t: "People can see who looked at their data.", d: "Anyone whose information is in Naro can see who accessed it, when, and why." },
      { t: "Data stays home.", d: "Data stays in the customer's own systems, inside the country. It belongs to the customer, who can export or delete all of it at any time. Naro collects no customer data." },
      { t: "Private by default.", d: "Names, ID numbers and phone numbers stay hidden unless the stated purpose truly needs them." },
    ],
    redTitle: "Red lines",
    red: [
      "We do not build tools to monitor journalists, political opponents, protesters, or religious or ethnic groups.",
      "We do not do weapons targeting or offensive operations against any country.",
      "We do not sell to customers who refuse audit logging.",
      "We do not allow searches across everyone's personal data without a second approver and a record.",
    ],
    outro: "If a contract breaks these principles, we will walk away from it and say so publicly.",
  },
  mn: {
    title: "Наро-гийн зарчмууд",
    intro: "Наро нь Монгол Улсад уурхай ажиллуулах, байгаль орчныг хамгаалах, гамшигт хариу арга хэмжээ авах, төрийн үйлчилгээ үзүүлэхийг илүү аюулгүй болгоход туслах программ хангамж бүтээдэг. Бид үүнийг олон нийтийн сайн сайхны төлөө бүтээдэг. Наро-д итгэх итгэл бол бидний гуйх зүйл биш, хэн ч шалгаж болох зүйл байх ёстой.",
    didTitle: "Бидний хийдэг зүйл",
    did: [
      { t: "Шийдвэрийг хүн гаргана.", d: "Манай хиймэл оюун тайлбарлаж, зөвлөмж өгнө. Өөрөө хэзээ ч үйлдэл хийхгүй. Зөвлөмж бүрийг нэртэй хүн батлах эсвэл татгалзах бөгөөд тэр шийдвэр бүртгэгдэнэ." },
      { t: "Хандалт бүр зорилготой.", d: "Хэн ч шалтгаанаа хэлэлгүйгээр өгөгдөл харахгүй. Өгөгдлийг зөвхөн цуглуулсан зорилгоор нь ашиглана." },
      { t: "Хандалт бүр бүртгэгдэнэ.", d: "Унших, хайх, экспортлох, өөрчлөх бүх үйлдэл засах, устгах боломжгүй бүртгэлд бичигдэнэ." },
      { t: "Хүмүүс өөрийн өгөгдлийг хэн харсныг харж чадна.", d: "Наро-д мэдээлэл нь байгаа хэн бүхэн түүнд хэн, хэзээ, ямар зорилгоор хандсаныг харж болно." },
      { t: "Өгөгдөл эх орондоо үлдэнэ.", d: "Өгөгдөл харилцагчийн өөрийн систем дотор, улсын хилийн дотор хадгалагдана. Өгөгдөл харилцагчийнх бөгөөд хүссэн үедээ бүгдийг экспортлох эсвэл устгах эрхтэй. Наро харилцагчийн өгөгдөл цуглуулдаггүй." },
      { t: "Хувийн мэдээлэл анхнаасаа нууцлагдсан.", d: "Нэр, регистрийн дугаар, утасны дугаар нь мэдэгдсэн зорилгод үнэхээр шаардлагагүй бол нууцлагдсан хэвээр байна." },
    ],
    redTitle: "Улаан шугам",
    red: [
      "Бид сэтгүүлч, улс төрийн өрсөлдөгч, жагсагч, шашин болон үндэстний бүлгийг хянах хэрэгсэл бүтээхгүй.",
      "Бид зэвсгийн бай тодорхойлох, аль ч улсын эсрэг довтолгооны ажиллагаа явуулахгүй.",
      "Бид аудитын бүртгэлээс татгалзсан харилцагчид борлуулахгүй.",
      "Бид хоёр дахь баталгаажуулагчгүй, бүртгэлгүйгээр бүх хүний хувийн мэдээллийг хайхыг зөвшөөрөхгүй.",
    ],
    outro: "Хэрэв гэрээ эдгээр зарчмыг зөрчвөл бид түүнээс татгалзаж, энэ тухай олон нийтэд нээлттэй хэлнэ.",
  },
};
