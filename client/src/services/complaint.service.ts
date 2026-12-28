import { apiClient, BASE_API_URL } from "../api/client";
import { API_ENDPOINTS } from "../api/endpoints";
import type { ApiResponse } from "../api/types";
import { getStoredAccessToken, setStoredAccessToken } from "../utils/storage";

const MAX_COMPLAINT_EVIDENCE_FILES = 5;

export interface ComplaintCategoryItem {
  id: string;
  name: string;
  description: string | null;
  departmentId: string;
  department?: { id: string; name: string };
}

export type ComplaintStatus =
  | "PENDING"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "RETURNED_TO_CLERK"
  | "RESOLVED"
  | "REJECTED"
  | "CLOSED";

export type ComplaintPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface ComplaintAttachmentItem {
  id: string;
  fileUrl: string;
  fileType: "IMAGE" | "PDF" | "VIDEO" | "DOCUMENT";
  originalFilename?: string | null;
}

export interface ComplaintAssignmentItem {
  id: string;
  assignmentType: "INSPECTION" | "REPAIR";
  status: "ASSIGNED" | "ACCEPTED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  assignedAt: string;
  acceptedAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  unassignedAt?: string | null;
  remarks?: string | null;
  assignee?: {
    id: string;
    fullname: string;
    role?: { name: string } | null;
  };
  assigner?: {
    id: string;
    fullname: string;
  };
}

export interface ComplaintEventItem {
  id: string;
  complaintId: string;
  eventType: string;
  description: string;
  metadata?: Record<string, unknown> | null;
  performedBy: string;
  createdAt: string;
  performer?: {
    id: string;
    fullname: string;
    userType?: "CITIZEN" | "EMPLOYEE";
  };
}

export interface ComplaintReportItem {
  id: string;
  complaintId: string;
  reportType: "INSPECTION" | "ENGINEER_INSTRUCTIONS" | "REPAIR_COMPLETION";
  content: string;
  createdAt: string;
  author?: {
    id: string;
    fullname: string;
  };
}

export interface ComplaintItem {
  id: string;
  referenceNumber: string;
  categoryId: string;
  description: string;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string | null;
  closedAt?: string | null;
  resolutionDescription?: string | null;
  rejectionReason?: string | null;
  locationArea: string;
  locationPincode: string;
  locationLandmark?: string | null;
  locationLatitude?: number | null;
  locationLongitude?: number | null;
  wardId?: string | null;
  category: { id: string; name: string };
  department?: { id: string; name: string };
  ward?: { id: string; name: string; wardNumber: number } | null;
  attachments?: ComplaintAttachmentItem[];
  assignments?: ComplaintAssignmentItem[];
  events?: ComplaintEventItem[];
  reports?: ComplaintReportItem[];
  citizen?: { id: string; fullname: string; email?: string; mobile_no?: string };
}

export interface ComplaintListResponse {
  complaints: ComplaintItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AssignedComplaintRecord {
  id: string;
  assignmentType: "INSPECTION" | "REPAIR";
  status: "ASSIGNED" | "ACCEPTED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  assignedAt: string;
  remarks?: string | null;
  complaint: ComplaintItem;
}

export interface AssignedListResponse {
  assignments: AssignedComplaintRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface DepartmentStaffMember {
  id: string;
  employeeId: string | null;
  fullname: string;
  mobile_no: string;
  roleName: string;
}

export interface SubmitComplaintPayload {
  categoryId: string;
  description: string;
  locationArea: string;
  locationPincode: string;
  locationLandmark?: string;
  locationLatitude?: number;
  locationLongitude?: number;
  wardId?: string;
  priority?: ComplaintPriority;
  evidenceFiles?: Array<{
    uri: string;
    name: string;
    type: string;
  }>;
}

/**
 * Uploads FormData via React Native's native XMLHttpRequest.
 * Note: Expo SDK 58's global fetch (expo/fetch) does not support `{ uri, name, type }`
 * parts in React Native's FormData and throws `Unsupported FormDataPart implementation`.
 * Using XMLHttpRequest without setting Content-Type lets React Native generate the
 * multipart/form-data boundary and stream local file URIs natively.
 */
function uploadFormDataWithXhr<T>(
  url: string,
  formData: FormData,
  token: string | null
): Promise<{ status: number; body: ApiResponse<T> | null }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.timeout = 60000;
    xhr.withCredentials = true;
    xhr.setRequestHeader("Accept", "application/json");
    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }

    xhr.onload = () => {
      let parsed: ApiResponse<T> | null = null;
      try {
        parsed = xhr.responseText ? (JSON.parse(xhr.responseText) as ApiResponse<T>) : null;
      } catch {
        parsed = null;
      }
      resolve({ status: xhr.status, body: parsed });
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading complaint. Please check your connection."));
    };

    xhr.ontimeout = () => {
      reject(new Error("Upload timed out. Please try again."));
    };

    xhr.send(formData as unknown as XMLHttpRequestBodyInit);
  });
}

export const complaintService = {
  getCategories: async (department: string = "Water"): Promise<ComplaintCategoryItem[]> => {
    const res = await apiClient.get<ApiResponse<ComplaintCategoryItem[]>>(
      API_ENDPOINTS.COMPLAINTS.CATEGORIES,
      { params: { department } }
    );
    return res.data.data ?? [];
  },

  submitComplaint: async (payload: SubmitComplaintPayload): Promise<ComplaintItem> => {
    if ((payload.evidenceFiles?.length ?? 0) > MAX_COMPLAINT_EVIDENCE_FILES) {
      throw new Error(`You can upload a maximum of ${MAX_COMPLAINT_EVIDENCE_FILES} evidence files per complaint.`);
    }

    const buildFormData = () => {
      const formData = new FormData();
      formData.append("categoryId", payload.categoryId);
      formData.append("description", payload.description);
      formData.append("locationArea", payload.locationArea);
      formData.append("locationPincode", payload.locationPincode);
      if (payload.locationLandmark) {
        formData.append("locationLandmark", payload.locationLandmark);
      }
      if (payload.locationLatitude !== undefined) {
        formData.append("locationLatitude", String(payload.locationLatitude));
      }
      if (payload.locationLongitude !== undefined) {
        formData.append("locationLongitude", String(payload.locationLongitude));
      }
      if (payload.wardId) {
        formData.append("wardId", payload.wardId);
      }
      if (payload.priority) {
        formData.append("priority", payload.priority);
      }
      if (payload.evidenceFiles && payload.evidenceFiles.length > 0) {
        for (const file of payload.evidenceFiles) {
          formData.append("evidence", {
            uri: file.uri,
            name: file.name,
            type: file.type,
          } as unknown as Blob);
        }
      }
      return formData;
    };

    const url = `${BASE_API_URL}${API_ENDPOINTS.COMPLAINTS.SUBMIT}`;
    let token = await getStoredAccessToken();
    let result = await uploadFormDataWithXhr<ComplaintItem>(url, buildFormData(), token);

    if (result.status === 401) {
      try {
        const refreshRes = await apiClient.post<ApiResponse<{ accessToken: string }>>(
          API_ENDPOINTS.AUTH.REFRESH,
          {},
          { withCredentials: true, timeout: 10000 }
        );
        const newToken = refreshRes.data?.data?.accessToken;
        if (newToken) {
          await setStoredAccessToken(newToken);
          token = newToken;
          result = await uploadFormDataWithXhr<ComplaintItem>(url, buildFormData(), token);
        }
      } catch {
        // Fall through to error handling
      }
    }

    if (result.status < 200 || result.status >= 300 || !result.body?.data) {
      throw new Error(
        result.body?.message || `Failed to submit complaint (HTTP ${result.status})`
      );
    }
    return result.body.data;
  },

  getMyComplaints: async (params?: {
    status?: ComplaintStatus;
    page?: number;
    limit?: number;
  }): Promise<ComplaintListResponse> => {
    const res = await apiClient.get<ApiResponse<ComplaintListResponse>>(
      API_ENDPOINTS.COMPLAINTS.MY_LIST,
      { params }
    );
    return (
      res.data.data ?? {
        complaints: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      }
    );
  },

  getMyComplaintDetail: async (complaintId: string): Promise<ComplaintItem> => {
    const res = await apiClient.get<ApiResponse<ComplaintItem>>(
      API_ENDPOINTS.COMPLAINTS.MY_DETAIL(complaintId)
    );
    if (!res.data.data) {
      throw new Error(res.data.message || "Complaint not found");
    }
    return res.data.data;
  },

  getComplaintTimeline: async (complaintId: string): Promise<ComplaintEventItem[]> => {
    const res = await apiClient.get<ApiResponse<ComplaintEventItem[]>>(
      API_ENDPOINTS.COMPLAINTS.TIMELINE(complaintId)
    );
    return res.data.data ?? [];
  },

  deleteMyComplaint: async (complaintId: string): Promise<void> => {
    await apiClient.delete<ApiResponse<{ success: boolean }>>(
      API_ENDPOINTS.COMPLAINTS.MY_DETAIL(complaintId)
    );
  },

  // ── Clerk / Engineer / Employee APIs ──

  getClerkComplaints: async (params?: {
    status?: ComplaintStatus;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<ComplaintListResponse> => {
    const res = await apiClient.get<ApiResponse<ComplaintListResponse>>(
      API_ENDPOINTS.COMPLAINTS.CLERK_LIST,
      { params }
    );
    return (
      res.data.data ?? {
        complaints: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      }
    );
  },

  getClerkComplaintDetail: async (complaintId: string): Promise<ComplaintItem> => {
    const res = await apiClient.get<ApiResponse<ComplaintItem>>(
      API_ENDPOINTS.COMPLAINTS.CLERK_DETAIL(complaintId)
    );
    if (!res.data.data) {
      throw new Error(res.data.message || "Complaint not found");
    }
    return res.data.data;
  },

  getEngineerComplaints: async (params?: {
    status?: ComplaintStatus;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<ComplaintListResponse> => {
    const res = await apiClient.get<ApiResponse<ComplaintListResponse>>(
      API_ENDPOINTS.COMPLAINTS.ENGINEER_LIST,
      { params }
    );
    return (
      res.data.data ?? {
        complaints: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      }
    );
  },

  getEngineerComplaintDetail: async (complaintId: string): Promise<ComplaintItem> => {
    const res = await apiClient.get<ApiResponse<ComplaintItem>>(
      API_ENDPOINTS.COMPLAINTS.ENGINEER_DETAIL(complaintId)
    );
    if (!res.data.data) {
      throw new Error(res.data.message || "Complaint not found");
    }
    return res.data.data;
  },

  getAssignedComplaints: async (params?: {
    status?: ComplaintStatus;
    page?: number;
    limit?: number;
  }): Promise<AssignedListResponse> => {
    const res = await apiClient.get<ApiResponse<AssignedListResponse>>(
      API_ENDPOINTS.COMPLAINTS.ASSIGNED_LIST,
      { params }
    );
    return (
      res.data.data ?? {
        assignments: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      }
    );
  },

  getDepartmentStaff: async (): Promise<DepartmentStaffMember[]> => {
    const res = await apiClient.get<ApiResponse<DepartmentStaffMember[]>>(
      API_ENDPOINTS.COMPLAINTS.DEPARTMENT_STAFF
    );
    return res.data.data ?? [];
  },

  assignComplaint: async (
    complaintId: string,
    payload: { assignedTo: string; assignmentType: "INSPECTION" | "REPAIR"; remarks?: string }
  ) => {
    const res = await apiClient.patch<ApiResponse<ComplaintAssignmentItem>>(
      API_ENDPOINTS.COMPLAINTS.ASSIGN(complaintId),
      payload
    );
    return res.data.data;
  },

  reassignComplaint: async (
    complaintId: string,
    payload: { assignmentId: string; newAssignedTo: string; remarks?: string }
  ) => {
    const res = await apiClient.patch<ApiResponse<ComplaintAssignmentItem>>(
      API_ENDPOINTS.COMPLAINTS.REASSIGN(complaintId),
      payload
    );
    return res.data.data;
  },

  resolveComplaint: async (complaintId: string, resolutionDescription: string) => {
    const res = await apiClient.patch<ApiResponse<{ success: boolean }>>(
      API_ENDPOINTS.COMPLAINTS.RESOLVE(complaintId),
      { resolutionDescription }
    );
    return res.data;
  },

  rejectComplaint: async (complaintId: string, rejectionReason: string) => {
    const res = await apiClient.patch<ApiResponse<{ success: boolean }>>(
      API_ENDPOINTS.COMPLAINTS.REJECT(complaintId),
      { rejectionReason }
    );
    return res.data;
  },

  updateAssignmentStatus: async (
    complaintId: string,
    status: "ACCEPTED" | "IN_PROGRESS",
    remarks?: string
  ) => {
    const res = await apiClient.patch<ApiResponse<{ success: boolean }>>(
      API_ENDPOINTS.COMPLAINTS.UPDATE_ASSIGNMENT_STATUS(complaintId),
      { status, remarks }
    );
    return res.data;
  },

  submitReport: async (
    complaintId: string,
    payload: {
      reportType: "INSPECTION" | "ENGINEER_INSTRUCTIONS" | "REPAIR_COMPLETION";
      content: string;
      metadata?: Record<string, unknown>;
    }
  ) => {
    const res = await apiClient.post<ApiResponse<ComplaintReportItem>>(
      API_ENDPOINTS.COMPLAINTS.SUBMIT_REPORT(complaintId),
      payload
    );
    return res.data.data;
  },

  submitEngineerInstructions: async (complaintId: string, content: string) => {
    const res = await apiClient.post<ApiResponse<ComplaintReportItem>>(
      API_ENDPOINTS.COMPLAINTS.ENGINEER_INSTRUCTIONS(complaintId),
      { reportType: "ENGINEER_INSTRUCTIONS", content }
    );
    return res.data.data;
  },

  getMyNotifications: async (): Promise<
    Array<{
      id: string;
      referenceId: string | null;
      title: string;
      message: string;
      type: string;
      isRead: boolean;
      createdAt: string;
    }>
  > => {
    const res = await apiClient.get<
      ApiResponse<
        Array<{
          id: string;
          referenceId: string | null;
          title: string;
          message: string;
          type: string;
          isRead: boolean;
          createdAt: string;
        }>
      >
    >(API_ENDPOINTS.COMPLAINTS.NOTIFICATIONS_MY);
    return res.data.data ?? [];
  },

  markNotificationRead: async (notificationId: string): Promise<void> => {
    await apiClient.patch(API_ENDPOINTS.COMPLAINTS.NOTIFICATION_READ(notificationId));
  },

  markAllNotificationsRead: async (): Promise<void> => {
    await apiClient.patch(API_ENDPOINTS.COMPLAINTS.NOTIFICATIONS_READ_ALL);
  },
};
