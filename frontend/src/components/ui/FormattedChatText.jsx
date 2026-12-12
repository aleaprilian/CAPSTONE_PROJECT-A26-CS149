// Merender teks chat dengan format Markdown ringan (**tebal**, *miring*, `kode`, dan tautan https://)
// secara aman sebagai elemen React murni (tanpa dangerouslySetInnerHTML).
const TOKEN_REGEX = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*|https?:\/\/[^\s)]+)/g;

function renderBaris(baris, keyPrefix) {
  const hasil = [];
  let terakhir = 0;
  let match;
  let idx = 0;

  TOKEN_REGEX.lastIndex = 0;
  while ((match = TOKEN_REGEX.exec(baris)) !== null) {
    if (match.index > terakhir) {
      hasil.push(baris.slice(terakhir, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      hasil.push(
        <strong key={key} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      hasil.push(
        <code key={key} className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-[11px] text-slate-800">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      hasil.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith('http://') || token.startsWith('https://')) {
      hasil.push(
        <a
          key={key}
          href={token}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-blue-600 underline hover:text-blue-700 break-all"
        >
          {token}
        </a>,
      );
    } else {
      hasil.push(token);
    }

    terakhir = match.index + token.length;
  }

  if (terakhir < baris.length) {
    hasil.push(baris.slice(terakhir));
  }
  return hasil;
}

export default function FormattedChatText({ text }) {
  if (!text) return null;
  const barisList = String(text).split('\n');
  return (
    <>
      {barisList.map((baris, idx) => (
        <span key={idx}>
          {renderBaris(baris, `l${idx}`)}
          {idx < barisList.length - 1 && <br />}
        </span>
      ))}
    </>
  );
}
