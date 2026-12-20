import { lazyLoad } from 'utils/loadable';

export const StudioPage = lazyLoad(
  () => import('./index'),
  module => module.StudioPage,
);
