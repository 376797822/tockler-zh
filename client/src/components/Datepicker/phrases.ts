export interface DatepickerPhrases {
    datepickerStartDatePlaceholder: string;
    datepickerStartDateLabel: string;
    datepickerEndDateLabel: string;
    datepickerEndDatePlaceholder: string;
    resetDates: string;
    close: string;
    /** Names the calendar for screen readers where no heading is shown in it. */
    dialogLabel: string;
}

export interface DateRangeInputPhrases extends DatepickerPhrases {
    startDateAriaLabel: string;
    endDateAriaLabel: string;
    startDatePlaceholder: string;
    endDatePlaceholder: string;
    /** Used while the range is one day and shows as a single field. */
    singleDateAriaLabel: string;
    singleDateTitle: string;
    chooseRange: string;
}

export const datepickerPhrases: DatepickerPhrases = {
    datepickerStartDatePlaceholder: '选择',
    datepickerStartDateLabel: '从',
    datepickerEndDatePlaceholder: '选择',
    datepickerEndDateLabel: '至',
    resetDates: '重置日期',
    close: '关闭',
    dialogLabel: '选择日期',
};

export const dateRangeInputPhrases: DateRangeInputPhrases = {
    ...datepickerPhrases,

    startDateAriaLabel: '开始日期',
    endDateAriaLabel: '结束日期',

    startDatePlaceholder: '开始日期',
    endDatePlaceholder: '结束日期',

    singleDateAriaLabel: '日期',
    singleDateTitle: '跳转到指定日期',
    chooseRange: '选择多天',
    // The calendar for a range has no heading. It is named as the button that leads to it.
    dialogLabel: '选择多天',
};
