type Fn = () => void;

const subs = new Set<Fn>();

export const subscribe = (f: Fn) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

export const emit = () => subs.forEach((f) => f());
