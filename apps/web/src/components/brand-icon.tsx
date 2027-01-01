import {
  siAppstore,
  siApple,
  siFacebook,
  siGoogle,
  siGoogleplay,
  siGooglepay,
  siInstagram,
  siMastercard,
  siPaytm,
  siPhonepe,
  siVisa,
  siWhatsapp,
  siX,
  siYoutube,
} from 'simple-icons';
import type { SimpleIcon } from 'simple-icons';

const brandIcons = {
  appStore: siAppstore,
  apple: siApple,
  facebook: siFacebook,
  google: siGoogle,
  googlePay: siGooglepay,
  googlePlay: siGoogleplay,
  instagram: siInstagram,
  mastercard: siMastercard,
  paytm: siPaytm,
  phonePe: siPhonepe,
  visa: siVisa,
  whatsapp: siWhatsapp,
  x: siX,
  youtube: siYoutube,
} satisfies Record<string, SimpleIcon>;

export type BrandIconName = keyof typeof brandIcons;

export function BrandIcon({
  name,
  size = 28,
  monochrome = false,
}: {
  name: BrandIconName;
  size?: number;
  monochrome?: boolean;
}) {
  const icon = brandIcons[name];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      height={size}
      viewBox="0 0 24 24"
      width={size}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d={icon.path} fill={monochrome ? 'currentColor' : `#${icon.hex}`} />
    </svg>
  );
}
