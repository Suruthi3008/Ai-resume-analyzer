import enum


class ApplicationStatus(str, enum.Enum):
    SAVED = "SAVED"
    APPLIED = "APPLIED"
    ASSESSMENT = "ASSESSMENT"
    INTERVIEW = "INTERVIEW"
    HR_INTERVIEW = "HR_INTERVIEW"
    OFFER = "OFFER"
    REJECTED = "REJECTED"
    WITHDRAWN = "WITHDRAWN"


class JobType(str, enum.Enum):
    FULL_TIME = "FULL_TIME"
    PART_TIME = "PART_TIME"
    CONTRACT = "CONTRACT"
    INTERNSHIP = "INTERNSHIP"


class WorkMode(str, enum.Enum):
    REMOTE = "REMOTE"
    HYBRID = "HYBRID"
    ON_SITE = "ON_SITE"


# Status groups used by dashboard metrics. Keep them in one place so every metric agrees.
TERMINAL_STATUSES = {ApplicationStatus.REJECTED, ApplicationStatus.WITHDRAWN}
INTERVIEW_STATUSES = {ApplicationStatus.INTERVIEW, ApplicationStatus.HR_INTERVIEW}
RESPONDED_STATUSES = {
    ApplicationStatus.ASSESSMENT,
    ApplicationStatus.INTERVIEW,
    ApplicationStatus.HR_INTERVIEW,
    ApplicationStatus.OFFER,
    ApplicationStatus.REJECTED,
}
