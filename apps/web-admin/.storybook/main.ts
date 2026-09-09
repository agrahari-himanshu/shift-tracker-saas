import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.tsx'],
  addons: ['@storybook/addon-essentials', '@storybook/addon-interactions', '@storybook/addon-links'],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  docs: {
    autodocs: true,
  },
  typescript: {
    reactDocgen: 'react-docgen-typescript',
  },
  viteFinal: (config, { configType }) => {
    if (configType === 'PRODUCTION') {
      config.build = config.build || {};
      config.build.rollupOptions = config.build.rollupOptions || {};
      config.build.rollupOptions.external = config.build.rollupOptions.external || [];
      const externals = config.build.rollupOptions.external;
      if (Array.isArray(externals)) {
        // Add all storybook internal modules as external
        externals.push(/^storybook\//);
      } else if (typeof externals === 'object') {
        externals['storybook'] = 'storybook';
      }
    }
    return config;
  },
};

export default config;
