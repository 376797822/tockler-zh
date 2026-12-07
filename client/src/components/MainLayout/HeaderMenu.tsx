import { AiOutlineAreaChart, AiOutlineQuestionCircle, AiOutlineSearch, AiOutlineSetting } from 'react-icons/ai';
import { LuChartGantt } from 'react-icons/lu';

import { Flex } from '@chakra-ui/react';
import { Link as RouterLink } from 'react-router-dom';
import { ColorModeSwitcher } from '../ColorModeSwitcher';
import { Header } from '../Header/Header';
import { MenuItem } from '../Header/MenuItem';

export const NAV_ITEMS = [
    { to: '/app/timeline', title: '时间线', icon: <LuChartGantt aria-hidden /> },
    { to: '/app/summary', title: '统计概览', icon: <AiOutlineAreaChart aria-hidden /> },
    { to: '/app/search', title: '搜索', icon: <AiOutlineSearch aria-hidden /> },
    { to: '/app/settings', title: '设置', icon: <AiOutlineSetting aria-hidden /> },
    { to: '/app/support', title: '支持与帮助', icon: <AiOutlineQuestionCircle aria-hidden /> },
];

export const HeaderMenu = () => (
    <Header brandLinkProps={{ to: '/app/timeline', as: RouterLink }}>
        <Flex as="nav" aria-label="Main" alignItems="stretch" flex="1" minW={0}>
            {NAV_ITEMS.map((item) => (
                <MenuItem key={item.to} {...item} />
            ))}
        </Flex>
        <Flex alignItems="center">
            <ColorModeSwitcher />
        </Flex>
    </Header>
);
