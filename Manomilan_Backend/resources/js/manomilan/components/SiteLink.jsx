import { Link as InertiaLink } from "@inertiajs/react";

export default function SiteLink({ href, ...props }) {
  return <InertiaLink href={href} preserveState prefetch="hover" cacheFor="15s" {...props} />;
}
