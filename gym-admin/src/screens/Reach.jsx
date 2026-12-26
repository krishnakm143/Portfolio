import {telLink, waLink} from "../../shared/phone.js";
import {ButtonLink} from "../ui/Button.jsx";
import {Icon} from "../ui/Icon.jsx";

export const CallLink = ({person, onUse}) => (
  <ButtonLink look="primary" href={telLink(person.phone)} onClick={onUse} aria-label={`Call ${person.name}`}><Icon name="call"
    size={20} />Call</ButtonLink>
);

export const WhatsAppLink = ({person, text, onUse, look = "outline", children = "WhatsApp"}) => (
  <ButtonLink look={look} href={waLink(person.phone, text)} target="_blank" rel="noopener noreferrer" onClick={onUse}
    aria-label={`${children} ${person.name}`}>{children}</ButtonLink>
);

export const showPhone = phone => phone.replace(/^(\d{5})(\d{5})$/, "$1 $2");
