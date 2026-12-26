import {useEffect, useState} from "react";

// Whether an element can be seen. True until the browser says otherwise.
export function useSeen(node) {
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    if (!window.IntersectionObserver || !node.current) return;
    const watch = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting));
    watch.observe(node.current);
    return () => watch.disconnect();
  }, [node]);
  return seen;
}
