import React from 'react';
import { EmptyState } from '../components/Common';

const NotFound = () => (
  <div className="max-w-xl mx-auto py-20 px-4">
    <EmptyState title="Page not found">The page you're looking for doesn't exist.</EmptyState>
  </div>
);

export default NotFound;
