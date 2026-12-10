import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: {
    // bulk uploads (questions, resources, student lists) are sent as JSON to server actions
    serverActions: { bodySizeLimit: '10mb' },
  },
};

export default nextConfig;
