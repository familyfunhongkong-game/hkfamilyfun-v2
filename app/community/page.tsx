import type { Metadata } from "next";
import CommunityPanel from "@/components/community/community-panel";
export const metadata:Metadata={title:"家長交流 | HK Family Fun",robots:{index:false,follow:false}};
export default function CommunityPage(){return <CommunityPanel/>;}
