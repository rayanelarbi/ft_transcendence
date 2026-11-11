import { peerlyNoUser } from "../assets";
import Conf from "../config";

type UserAvatarProps = {
  src?: string | null;
  alt: string;
  className?: string;
};

function UserAvatar({ src, alt, className }: UserAvatarProps) {
  const resolvedSource = src?.startsWith("/uploads/")
    ? `${Conf.BACKEND_URL}${src}`
    : src || peerlyNoUser;

  const useFallback = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const image = event.currentTarget;

    image.onerror = null;
    image.src = peerlyNoUser;
  };

  return (
    <img
      src={resolvedSource}
      alt={alt}
      className={className}
      referrerPolicy="no-referrer"
      onError={useFallback}
    />
  );
}

export default UserAvatar;
