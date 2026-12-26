export function Figure({big, small, tone = "plain"}) {
  return (
    <span className={`figure figure-${tone}`} data-size={big.length < 4 ? "s" : big.length < 7 ? "m" : big.length < 9 ? "l" : "xl"}>
      <b>{big}</b>{small && <> <small>{small}</small></>}
    </span>
  );
}
