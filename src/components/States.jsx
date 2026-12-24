import Icon from './Icon'

// Loading placeholders and empty states (FT-35).
export function Skeleton({ lines = 3, big = false }) {
  return (
    <div className="skel" aria-busy="true" aria-label="Loading">
      {big && <i className="big" />}
      {Array.from({ length: lines }, (_, i) => <i key={i} className={i === lines - 1 ? 'short' : ''} />)}
    </div>
  )
}

export function Empty({ icon = 'sparkle', title, text, action, onAction }) {
  return (
    <div className="empty">
      <span className="ico"><Icon name={icon} size={24} /></span>
      <b>{title}</b>
      {text && <p>{text}</p>}
      {action && <button className="btn sm soft" onClick={onAction}>{action}</button>}
    </div>
  )
}
