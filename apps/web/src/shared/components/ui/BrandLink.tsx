import { Link } from 'react-router'

import { brand } from '@/shared/config/brand'

export function BrandLink() {
  return (
    <Link to="/" className="brand-link">
      <img
        className="brand-symbol brand-symbol-light"
        src={brand.symbol}
        alt=""
        width={36}
        height={36}
      />
      <img
        className="brand-symbol brand-symbol-dark"
        src={brand.symbolDark}
        alt=""
        width={36}
        height={36}
      />
      <span>{brand.name}</span>
    </Link>
  )
}
