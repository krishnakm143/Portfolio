// A heading whose letters rise in one after another. Screen readers get the plain text.
export default function Title({as: Tag = "h3", lines, ...rest}) {
  let i = 0;
  return (
    <Tag className="title" aria-label={lines.join(" ")} style={{"--n": Math.max(...lines.map(l => l.length))}} {...rest}>
      {lines.map(line => (
        <span className="line" key={line} aria-hidden="true">
          {[...line].map((c, n) => <span className="ch" key={n} style={{"--i": i++}}>{c === " " ? "\u00a0" : c}</span>)}
        </span>
      ))}
    </Tag>
  );
}
