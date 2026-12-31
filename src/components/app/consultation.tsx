import { RiDownloadLine, RiExternalLinkLine, RiWechatLine } from '@remixicon/react';
import { Button, ButtonLink } from '@/components/base/buttons/button';
import { Modal, ModalBody, ModalHeader, ModalTrigger } from '@/components/base/modal/modal';
import { coaching } from '@/data/site';
import { withBase } from '@/lib/url';
import { cx } from '@/utils/cx';

const qr = withBase('/contact/wechat-qr.png');
// 外站的表单由 JS 渲染，支持文本片段的浏览器会在表单加载后定位到首项。
const formUrl = `https://gaokao.whalestack.cn/portal?interestDirection=${encodeURIComponent('博士申请')}#consult:~:text=${encodeURIComponent('咨询信息')}`;

const { served } = coaching;
const count = served && `${served.students.toLocaleString('zh-CN')}${served.lowerBound ? '+' : ''}`;
const service = '专业团队 · 申博全流程辅导';
const description = served ? `${served.scope}已服务 ${count} 名学生` : service;

/** 独立辅导页和弹窗使用同一张微信二维码。 */
export function ConsultationContent({ topic }: { topic?: string }) {
  return (
    <div className="flex w-full flex-col items-center gap-4 text-center">
      <div className="flex flex-col gap-1">
        <p className="text-headline-semibold text-text-primary">{service}</p>
        <p className="text-body-2-regular text-balance text-text-secondary">
          {topic ? <>添加后请说明「{topic}」和需要辅导的内容。</> : '选校定位、联系导师、研究计划与面试准备'}
        </p>
        {served && <p className="text-body-2-medium text-link">{description}</p>}
      </div>
      <img src={qr} alt="耿博士的微信二维码" width={216} height={216}
        className="size-54 max-w-full rounded-2xl border border-border-button-default object-contain" />
      <div className="flex flex-col gap-1">
        <p className="text-body-medium text-text-primary">微信扫码添加耿博士</p>
        <p className="text-body-2-regular text-balance text-text-secondary">微信内长按识别，或保存后从相册扫码。</p>
      </div>
      <div className="flex w-full flex-wrap justify-center gap-2">
        <ButtonLink href={qr} download="预约辅导-耿博士.png" leadingIcon={RiDownloadLine} className="max-sm:[&>svg]:hidden">保存二维码</ButtonLink>
        <ButtonLink href={formUrl} target="_blank" rel="noopener noreferrer" variant="secondary" trailingIcon={RiExternalLinkLine} className="max-sm:[&>svg]:hidden">填写预约表单</ButtonLink>
      </div>
      <p className="w-full border-t border-separator-border pt-4 text-body-2-regular text-balance text-text-secondary">
        数智升学提供辅导，不影响本站招生信息和排序。
      </p>
    </div>
  );
}

export function ConsultationButton({ topic }: { topic?: string }) {
  return (
    <ModalTrigger>
      {topic ? (
        <Button variant="secondary" leadingIcon={RiWechatLine} className="flex-1 sm:flex-none">预约辅导</Button>
      ) : (
        <Button
          aria-label="预约辅导"
          aria-description={description}
          leadingIcon={RiWechatLine}
          className={cx(
            'h-8 rounded-full px-1.5 text-body-2-medium max-sm:[&>svg]:hidden sm:px-2 sm:text-body-medium',
            'xl:fixed xl:end-2.5 xl:top-1/2 xl:size-16 xl:-translate-y-1/2 xl:flex-col xl:gap-0 xl:overflow-visible xl:p-0 xl:pb-3',
            'xl:shadow-md xl:ring-2 xl:ring-accent-400/20 xl:hover:shadow-lg xl:hover:ring-accent-400/35',
            'xl:max-[89rem]:[&>svg]:hidden min-[89rem]:[&>svg]:size-4',
            'min-[84rem]:end-4 min-[84rem]:size-22 min-[89rem]:end-7.5 min-[89rem]:size-27 2xl:end-11 2xl:size-30',
          )}
        >
          <span aria-hidden="true" className="hidden flex-col items-center xl:flex">
            <span className="text-caption-2-medium min-[84rem]:text-caption-1-medium min-[89rem]:text-body-2-medium">
              {served ? (served.scope === '申博辅导' ? '已辅导学生' : '平台已服务') : '专业团队'}
            </span>
            <span className={cx('text-body-semibold tabular-nums', count && count.length > 6
              ? 'xl:max-[84rem]:text-caption-2-bold min-[84rem]:text-headline-semibold min-[89rem]:text-title-2-semibold'
              : 'min-[84rem]:text-title-3-semibold min-[89rem]:text-title-2-semibold 2xl:text-title-1-semibold')}>
              {count ?? '全流程'}{served && <span className="text-caption-1-medium"> 人</span>}
            </span>
          </span>
          <span className="xl:absolute xl:-bottom-2.5 xl:rounded-full xl:border xl:border-accent-400/30 xl:bg-background-primary-default xl:px-1.5 xl:py-0.5 xl:text-caption-1-semibold xl:text-link xl:shadow-sm min-[84rem]:px-2.5 min-[84rem]:py-1 min-[84rem]:text-body-medium">
            预约辅导
          </span>
        </Button>
      )}
      <Modal size="sm">
        <ModalHeader title="预约辅导" closeLabel="关闭" />
        <ModalBody><ConsultationContent topic={topic} /></ModalBody>
      </Modal>
    </ModalTrigger>
  );
}
