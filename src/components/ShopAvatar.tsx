import { useState } from 'react';
import { getShopMonogram } from '../utils/shopDirectory';

export function ShopAvatar({
  shopName,
  iconUrl,
  size = 'md',
}: {
  shopName: string;
  iconUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);
  const showImg = Boolean(iconUrl) && !failed;
  return (
    <div className={`shop-avatar shop-avatar-${size}`}>
      {showImg ? (
        <img
          src={iconUrl}
          alt={`${shopName} shop icon`}
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="shop-avatar-fallback" aria-hidden="true">
          {getShopMonogram(shopName)}
        </span>
      )}
    </div>
  );
}
