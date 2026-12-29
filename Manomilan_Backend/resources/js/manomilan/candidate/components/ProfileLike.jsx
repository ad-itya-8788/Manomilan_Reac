import { useState } from "react";
import { Heart } from "lucide-react";
import { useCandidateAccess } from "../access-context";
import { setProfileLike } from "../api";

export default function ProfileLike({ profile }) {
  const { can, likes, updateLike } = useCandidateAccess();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!profile || !can("matches") || !can("detail.like")) return null;
  const id = Number(profile.id);
  const liked = likes?.has(id) ?? !!profile.liked;
  const locked = liked && !can("shortlists.remove");
  const label = locked ? "Liked" : liked ? "Unlike" : "Like profile";
  const toggle = async () => {
    setBusy(true);
    setError("");
    try {
      updateLike(id, await setProfileLike(id, !liked));
    } catch (e) {
      setError(e.message || "Could not update like.");
    } finally {
      setBusy(false);
    }
  };
  return <>
    <button type="button" className="cnd-btn cnd-btn-ghost" style={{ paddingInline: 6, minWidth: 32, alignSelf: "center" }} disabled={busy || locked}
      title={label} aria-label={label} aria-pressed={liked} onClick={toggle}>
      <Heart size={16} fill={liked ? "currentColor" : "none"} />
    </button>
    {error && <small role="alert">{error}</small>}
  </>;
}
