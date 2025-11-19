/**
 * Optimized Intersection Observer Hook
 * For lazy loading and performance optimization
 */

import { useEffect, useState, useRef } from 'react';

interface UseIntersectionObserverOptions extends IntersectionObserverInit {
  freezeOnceVisible?: boolean;
  initialIsIntersecting?: boolean;
}

export function useIntersectionObserver(
  elementRef: React.RefObject<Element>,
  {
    threshold = 0,
    root = null,
    rootMargin = '0%',
    freezeOnceVisible = false,
    initialIsIntersecting = false,
  }: UseIntersectionObserverOptions = {}
) {
  const [isIntersecting, setIsIntersecting] = useState(initialIsIntersecting);
  const [hasBeenVisible, setHasBeenVisible] = useState(false);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        const elementIsIntersecting = entry.isIntersecting;
        
        if (elementIsIntersecting && !hasBeenVisible) {
          setHasBeenVisible(true);
        }
        
        if (!freezeOnceVisible || !hasBeenVisible) {
          setIsIntersecting(elementIsIntersecting);
        }
      },
      { threshold, root, rootMargin }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [elementRef, threshold, root, rootMargin, freezeOnceVisible, hasBeenVisible]);

  return { 
    isIntersecting, 
    hasBeenVisible 
  };
}