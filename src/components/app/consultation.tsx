import { RiDownloadLine, RiExternalLinkLine, RiWechatLine } from '@remixicon/react';
import { Button, ButtonLink } from '@/components/base/buttons/button';
import { Modal, ModalBody, ModalHeader, ModalTrigger } from '@/components/base/modal/modal';
import { withBase } from '@/lib/url';

const qr = withBase('/contact/wechat-qr.png');
// 外站的表单由 JS 渲染，支持文本片段的浏览器会在表单加载后定位到首项。
const formUrl = `https://gaokao.whalestack.cn/portal?interestDirection=${encodeURIComponent('博士申请')}#consult:~:text=${encodeURIComponent('咨询信息')}`;

/** 独立咨询页和弹窗使用同一张微信二维码。 */
export function ConsultationContent({ topic }: { topic?: string }) {
  return (
    <div className="flex w-full flex-col items-center gap-4 text-center">
      <div className="flex flex-col gap-1">
        <p className="text-headline-semibold text-text-primary">微信扫码添加耿博士</p>
        <p className="text-body-2-regular text-text-secondary">
          {topic ? <>添加后请说明「{topic}」和你想咨询的问题。</> : '可咨询选校、研究计划、联系导师与面试准备。'}
        </p>
      </div>
      <img src={qr} alt="耿博士的微信二维码" width={216} height={216}
        className="size-54 max-w-full rounded-2xl border border-border-button-default object-contain" />
      <p className="text-body-2-regular text-text-secondary">
        微信内可长按识别，也可保存图片后用微信「扫一扫」从相册选择。
      </p>
      <div className="flex w-full flex-wrap justify-center gap-2">
        <ButtonLink href={qr} download="申博咨询-耿博士.png" leadingIcon={RiDownloadLine} className="max-sm:[&>svg]:hidden">保存二维码</ButtonLink>
        <ButtonLink href={formUrl} target="_blank" rel="noopener noreferrer" variant="secondary" trailingIcon={RiExternalLinkLine} className="max-sm:[&>svg]:hidden">填写咨询表单</ButtonLink>
      </div>
      <p className="w-full border-t border-separator-border pt-4 text-body-2-regular text-text-secondary">
        咨询由数智升学提供，不影响本站的招生信息和排序。
      </p>
    </div>
  );
}

export function ConsultationButton({ topic }: { topic?: string }) {
  return (
    <ModalTrigger>
      {topic ? (
        <Button variant="secondary" leadingIcon={RiWechatLine} className="flex-1 sm:flex-none">微信咨询</Button>
      ) : <Button
        aria-label="预约咨询"
        leadingIcon={RiWechatLine}
        className="h-8 rounded-full px-2 max-sm:[&>svg]:hidden xl:fixed xl:end-4 xl:top-1/2 xl:h-auto xl:w-14 xl:-translate-y-1/2 xl:flex-col xl:gap-1 xl:rounded-2xl xl:py-3 xl:shadow-md"
      >
        <span><span className="hidden xl:block">预约</span>咨询</span>
      </Button>}
      <Modal size="sm">
        <ModalHeader title="预约申博咨询" closeLabel="关闭" />
        <ModalBody><ConsultationContent topic={topic} /></ModalBody>
      </Modal>
    </ModalTrigger>
  );
}
