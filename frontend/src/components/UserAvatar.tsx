import { peerlyNoUser } from "../assets";

type UserAvatarProps = {
  src?: string | null;
  alt: string;
  className?: string;
};

function UserAvatar({ src, alt, className }: UserAvatarProps) {
  const useFallback = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const image = event.currentTarget;

    image.onerror = null;
    image.src = peerlyNoUser;
  };

  return (
    <img
      src={src || peerlyNoUser}
      alt={alt}
      className={className}
      referrerPolicy="no-referrer"
      onError={useFallback}
    />
  );
}

export default UserAvatar;
