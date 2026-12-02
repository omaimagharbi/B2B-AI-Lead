import React from 'react'
// Remplace next/link dans la demo : navigation interne par le fragment d'URL (#/cabinet/...)
export default function Link({ href, children, prefetch: _p, replace: _r, scroll: _s, ...rest }: any) {
  return <a href={'#' + (typeof href === 'string' ? href : '/cabinet')} {...rest}>{children}</a>
}
