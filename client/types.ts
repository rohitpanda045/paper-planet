export type BusinessSegment = 'stationery' | 'iot' | 'hardware';

export type AvailabilityStatus =
  | 'Enquire for Availability'
  | 'In Stock'
  | 'Made to Order'
  | 'Out of Stock';

export type EnquiryStatus = 'New' | 'In Review' | 'Responded' | 'Closed';

export type EnquiryType = 'general' | 'product' | 'project' | 'cart_request';

export interface ProductSpec {
  key: string;
  value: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  createdAt: string;
}

export interface SellerProfile {
  id: string;
  storeName: string;
  ownerName: string;
  email: string;
  phone: string;
  bio: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  segment: BusinessSegment;
  description: string;
  imageUrl: string;
  sortOrder: number;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  categoryName?: string;
  categorySlug?: string;
  subcategory: string;
  segment: BusinessSegment;
  shortDescription: string;
  description: string;
  price: number | null;
  discountPercent: number;
  currency: string;
  availability: AvailabilityStatus;
  isSample: boolean;
  featured: boolean;
  imageUrl: string;
  galleryImages: string[];
  specifications: ProductSpec[];
  compatibility: string;
  sku: string;
  published: boolean;
  sellerId: string | null;
  sellerName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  slug: string;
  category: string;
  shortDescription: string;
  overview: string;
  problemStatement: string;
  keyFeatures: string[];
  techStack: string[];
  systemRequirements: string;
  installationInstructions: string;
  demoUrl: string;
  repositoryUrl: string;
  sourceCodeAvailable: string;
  screenshotUrl: string;
  galleryImages: string[];
  price: number | null;
  discountPercent: number;
  currency: string;
  isSample: boolean;
  published: boolean;
  sellerId: string | null;
  sellerName?: string;
  createdAt: string;
  updatedAt: string;
}

export type CartItemType = 'product' | 'project';

export interface CartItem {
  itemType: CartItemType;
  itemId: string;
  slug: string;
  name: string;
  categoryLabel: string;
  segment?: BusinessSegment;
  price: number | null;
  discountPercent: number;
  currency: string;
  imageUrl: string;
  sellerName?: string;
  quantity: number;
}

export interface Enquiry {
  id: string;
  type: EnquiryType;
  userId?: string | null;
  name: string;
  email: string;
  phone: string;
  subject: string;
  category: string;
  message: string;
  referenceId: string;
  referenceTitle: string;
  items: CartItem[];
  status: EnquiryStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SiteSettings {
  tagline: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  businessHours: string;
  socialGithub: string;
  socialLinkedin: string;
  socialInstagram: string;
  socialYoutube: string;
}

export interface AdminStats {
  totalProducts: number;
  publishedProducts: number;
  totalProjects: number;
  publishedProjects: number;
  totalCategories: number;
  totalSellers: number;
  totalUsers: number;
  totalEnquiries: number;
  newEnquiries: number;
  recentEnquiries: Enquiry[];
}

export interface SellerStats {
  totalProducts: number;
  publishedProducts: number;
  draftProducts: number;
  totalProjects: number;
  publishedProjects: number;
  draftProjects: number;
  totalEnquiries: number;
}
