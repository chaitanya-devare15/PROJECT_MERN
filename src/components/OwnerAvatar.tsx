import React, { useState } from 'react';
import { AccountProfile } from '../types/reloop';

interface OwnerAvatarProps {
  owner: AccountProfile;
  size?: 'sm' | 'md';
}

export const OwnerAvatar: React.FC<OwnerAvatarProps> = ({ owner, size = 'md' }) => {
  const [imgError, setImgError] = useState(false);

  const dims = size === 'sm' ? 'w-8 h-8 text-[11px]' : 'w-11 h-11 text-[13px]';

  if (owner.avatarUrl && !imgError) {
    return (
      <img
        src={owner.avatarUrl}
        alt={owner.name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${dims} rounded-full object-cover border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant shrink-0`}
      />
    );
  }

  return (
    <div
      aria-label={owner.name}
      className={`${dims} rounded-full border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-headline font-bold flex items-center justify-center shrink-0`}
    >
      {owner.initials}
    </div>
  );
};
