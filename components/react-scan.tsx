"use client";

import { scan } from "react-scan";
import { useEffect } from "react";

export const ReactScan: React.FC = () => {
	useEffect(() => {
		scan({ enabled: true });
	}, []);

	return null;
};
