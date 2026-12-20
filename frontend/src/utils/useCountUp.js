import { useEffect, useState } from 'react';

export function useCountUp(targetValue, duration = 500) {
  const numericVal = Number(targetValue);
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (isNaN(numericVal)) {
      setCount(targetValue);
      return;
    }
    let startTime = null;
    let animationFrame;

    const animate = (currentTime) => {
      if (!startTime) startTime = currentTime;
      const progress = Math.min((currentTime - startTime) / duration, 1);
      // ease-out cubic
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(easeProgress * numericVal));

      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      } else {
        setCount(numericVal);
      }
    };

    animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, [numericVal, duration]);

  return isNaN(numericVal) ? targetValue : count;
}
