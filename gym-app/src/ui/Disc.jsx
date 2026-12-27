// A weight plate, the mark of a day of training and of an award.
export default function Disc({tone = "yellow", children, ...rest}) {
  return <span className="disc" data-tone={tone} {...rest}>{children}</span>;
}
