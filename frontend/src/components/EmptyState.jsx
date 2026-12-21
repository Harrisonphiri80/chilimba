export default function EmptyState({ title, text, children }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      {text && <p className="muted" style={{ margin: '0 0 16px' }}>{text}</p>}
      {children}
    </div>
  );
}
