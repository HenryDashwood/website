import React from "react";

const Content = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="flex justify-center overflow-x-clip px-4 pt-8 pb-16 sm:px-6 sm:pt-12 md:px-8">
      <div className="flex w-full flex-col">
        <div className="prose-content w-full">{children}</div>
      </div>
    </div>
  );
};

export default Content;
